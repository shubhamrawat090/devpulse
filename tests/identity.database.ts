import "dotenv/config";
import { headers as nextHeaders } from "next/headers";
import { identityRuntime } from "../src/server/identity/runtime";
import { CaptureConflict } from "../src/modules/learning/capture";
import * as resources from "../src/app/api/resources/route";
import * as notes from "../src/app/api/work-notes/route";
import { PATCH } from "../src/app/api/resources/[id]/status/route";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("../src/server/identity/runtime", () => ({ identityRuntime: vi.fn() }));
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { makeSignature, symmetricEncrypt, symmetricDecrypt } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDatabase } from "../src/server/database";
import { databaseUrl } from "../src/server/env";
import { createAuth } from "../src/server/identity/auth";
import { verifySession } from "../src/server/identity/actor";
import { credentialCustody } from "../src/server/identity/custody";
import { ownedRecords } from "../src/server/private-records";

vi.mock("server-only", () => ({}));

const fingerprint = (value: string) => createHash("sha256").update(value).digest("hex");
const url = new URL(databaseUrl(process.env));
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    fingerprint(url.hostname + url.pathname) !== process.env.DEVPULSE_TEST_TARGET_SHA256) {
  throw new Error("Select an isolated test database explicitly");
}

const db = createDatabase();
const fresh = () => randomBytes(32).toString("base64url");
const secret = fresh();
const key = { currentVersion: 1, keys: new Map([[1, secret]]) };
const auth = createAuth(db, {
  origin: "https://identity.example.test", clientId: "fixture", clientSecret: fresh(),
  secrets: [{ version: 1, value: secret }],
});
const a = randomUUID(), b = randomUUID();
const alice = ownedRecords(db, { userId: a });
const bob = ownedRecords(db, { userId: b });
const stories = [randomUUID(), randomUUID()];
const resourceA = randomUUID(), resourceB = randomUUID(), noteB = randomUUID();
const accountId = String(randomBytes(6).readUIntBE(0, 6) + 1);
const period = {
  timezone: "UTC",
  periodStart: new Date("2026-12-30T00:00:00Z"),
  periodEnd: new Date("2026-12-31T00:00:00Z"),
};
function draft(storyId: string, sourceId: string) {
  return { storyId, baseRevisionId: null, ...period, sourceIds: [sourceId],
    claims: [{ section: "LEARNING" as const, text: "Saved reference", evidence: [sourceId] }] };
}
let bRevision: string;
const userIds = [a, b];
const email = (id: string) => id + "@example.invalid";

beforeAll(async () => {
  await db.foundation.findUniqueOrThrow({ where: { id: 1 } });
  await db.$transaction(async tx => {
    for (const [i, id] of userIds.entries()) {
      await tx.user.create({ data: {
        id, name: "Synthetic", email: email(id), emailVerified: true, timezone: "Asia/Kolkata",
        accounts: { create: { id: randomUUID(), providerId: "github", accountId: i ? "9" + accountId : accountId } },
        stories: { create: { id: stories[i] } },
      } });
      const resourceId = i ? resourceB : resourceA;
      await tx.source.create({ data: { id: resourceId, ownerId: id, kind: "RESOURCE" } });
      await tx.learningResource.create({ data: {
        id: resourceId, ownerId: id, originalUrl: "https://example.invalid/docs",
        title: "Original", domain: "example.invalid", category: "TECHNICAL_REFERENCE", type: "DOCUMENTATION",
      } });
    }
    await tx.source.create({ data: { ownerId: b, id: noteB, kind: "NOTE" } });
    await tx.workNote.create({ data: { ownerId: b, id: noteB, text: "Synthetic", occurredAt: new Date() } });
  }, { timeout: 15000 });
  bRevision = (await bob.append(draft(stories[1], resourceB))).id;
});

afterAll(async () => {
  try {
    // Evidence protects live sources. Remove the test stories before their sources.
    const fixture = { OR: userIds.map(id => ({ id, email: email(id) })) };
    await db.$transaction([
      db.story.deleteMany({ where: { owner: fixture } }),
      db.user.deleteMany({ where: fixture }),
    ]);
    expect(await db.user.count({ where: { id: { in: userIds } } })).toBe(0);
    expect(await db.source.count({ where: { ownerId: { in: userIds } } })).toBe(0);
    expect(await db.storyRevision.count({ where: { ownerId: { in: userIds } } })).toBe(0);
  } finally { await db.$disconnect(); }
});

describe("private records", () => {
  it("gives foreign and absent resource IDs the same failure", async () => {
    for (const id of [resourceB, randomUUID()])
      await expect(alice.resource(id)).rejects.toThrow(/^Record unavailable$/);
    expect(await alice.resource(resourceA)).not.toHaveProperty("ownerId");
  });
  it("prevents foreign writes and records real status changes exactly once", async () => {
    await expect(alice.changeStatus(resourceB, "STUDIED")).rejects.toThrow("Record unavailable");
    expect((await bob.resource(resourceB)).status).toBe("SAVED");
    await alice.changeStatus(resourceA, "IN_PROGRESS");
    await alice.changeStatus(resourceA, "IN_PROGRESS");
    const where = { ownerId: a, resourceId: resourceA };
    expect(await db.learningStatusChange.findMany({ where })).toMatchObject([
      { previousStatus: "SAVED", newStatus: "IN_PROGRESS" },
    ]);
    await expect(db.learningStatusChange.updateMany({ where, data: { newStatus: "STUDIED" } })).rejects.toThrow();
  });
  it("cannot delete another user's independent note or widen filters", async () => {
    await expect(alice.deleteNote(noteB)).rejects.toThrow("Record unavailable");
    await expect(bob.deleteNote(undefined as unknown as string)).rejects.toThrow("Record unavailable");
    const note = await db.workNote.findUniqueOrThrow({ where: { ownerId_id: { ownerId: b, id: noteB } } });
    expect(note.provenance).toBe("SELF_REPORTED");
  });
  it("rejects foreign source selection even with forged owner fields", async () => {
    const forged = { ...draft(stories[0], resourceB), ownerId: b, userId: b };
    await expect(alice.append(forged)).rejects.toThrow("Record unavailable");
  });
  it("rolls back the revision when a claim references another owner's snapshot", async () => {
    const input = draft(stories[0], resourceA);
    input.claims[0].evidence = [resourceB];
    await expect(alice.append(input)).rejects.toThrow("Record unavailable");
    expect(await db.storyRevision.count({ where: { ownerId: a } })).toBe(0);
  });
  it("cannot view foreign revisions or advance a foreign pointer", async () => {
    await expect(alice.revision(bRevision)).rejects.toThrow("Record unavailable");
    await expect(alice.append({ ...draft(stories[1], resourceA), baseRevisionId: bRevision }))
      .rejects.toThrow("Record unavailable");
    expect(await db.story.findUnique({ where: { ownerId_id: { ownerId: b, id: stories[1] } } }))
      .toMatchObject({ currentRevisionId: bRevision });
  });
  it("preserves snapshots, all six sections, earlier revisions and rejects stale saves", async () => {
    const input = draft(stories[0], resourceA);
    const first = await alice.append(input);
    await db.learningResource.update({ where: { ownerId_id: { ownerId: a, id: resourceA } },
      data: { title: "Updated" } });
    const second = await alice.append({ ...input, baseRevisionId: first.id });
    expect(second.number).toBe(2);
    const old = await alice.revision(first.id);
    expect(old.sections.map(s => s.kind)).toEqual(["OVERVIEW","BUILDING","LEARNING","TIMELINE","PROJECTS","PROVENANCE"]);
    expect(old.sections[2].claims[0].links[0].snapshot.snapshot).toBe("Original");
    expect((await alice.revision(second.id)).sections[2].claims[0].links[0].snapshot.snapshot).toBe("Updated");
    await expect(alice.append({ ...input, baseRevisionId: first.id })).rejects.toThrow("Record unavailable");
    await expect(db.claim.updateMany({ where: { ownerId: a, revisionId: first.id },
      data: { text: "overwrite" } })).rejects.toThrow();
    await expect(db.storySection.create({ data: { ownerId: a, revisionId: first.id,
      kind: "LEARNING", position: 2 } })).rejects.toThrow();
  });
});

describe("PostgreSQL constraints independent of DAL", () => {
  it("enforces tenant and revision composite references, current story and revision number", async () => {
    const storyId = randomUUID();
    const ownerId = a;
    await db.story.create({ data: { ownerId, id: storyId } });
    const r = await db.storyRevision.create({ data: { ownerId, storyId, number: 1, ...period } });
    const revisionId = r.id;
    await db.storySection.create({ data: { ownerId, revisionId, kind: "BUILDING", position: 0 } });
    const claim = await db.claim.create({ data: {
      ownerId, revisionId, sectionKind: "BUILDING", text: "Synthetic", position: 0,
    } });
    await expect(db.storyRevision.create({ data: { ownerId, storyId, number: 1, ...period } }))
      .rejects.toMatchObject({ code: "P2002" });
    const existing = await db.storyRevision.create({
      data: { ownerId, storyId: stories[0], number: 10, ...period },
    });
    await db.revisionSource.create({ data: {
      ownerId, revisionId: existing.id, sourceId: resourceA, snapshot: "Other revision", provenance: "CAPTURED",
    } });
    for (const id of [bRevision, existing.id]) {
      await expect(db.story.update({ where: { ownerId_id: { ownerId, id: storyId } },
        data: { currentRevisionId: id } })).rejects.toMatchObject({ code: "P2003" });
    }
    await expect(db.revisionSource.create({ data: {
      ownerId, revisionId, sourceId: resourceB, snapshot: "forged", provenance: "CAPTURED",
    } })).rejects.toMatchObject({ code: "P2003" });
    for (const sourceId of [resourceA, resourceB]) {
      await expect(db.evidenceLink.create({ data: { ownerId, revisionId, sourceId, claimId: claim.id } }))
        .rejects.toMatchObject({ code: "P2003" });
    }
  });
  it("rejects a second binding of a stable GitHub subject and invalid timezones", async () => {
    await expect(db.account.updateMany({ where: { userId: b }, data: { accountId } }))
      .rejects.toMatchObject({ code: "P2002" });
    await expect(db.user.update({ where: { id: a }, data: { timezone: "Not/AZone" } })).rejects.toThrow();
  });
});

describe("private capture", () => {
  beforeAll(() => {
    vi.stubEnv("CAPTURE_HMAC_KEYS", "v1:" + randomBytes(32).toString("hex"));
    return () => vi.unstubAllEnvs();
  });
  const resource = { url: "https://youtu.be/0123456789_", category: "LEARNING_MATERIAL" };
  const body = { text: "  synthetic investigation  " };

  it("serializes concurrent saves and preserves original acknowledgements", async () => {
    const key = randomUUID();
    const where = { ownerId: a };
    const before = await db.source.count({ where });
    const save = () => alice.capture("RESOURCE", key, resource);
    const [first, second] = await Promise.all([save(), save()]);
    expect(first).toEqual(second);
    expect(first).toMatchObject({ domain: "youtu.be", type: "YOUTUBE", youtubeVideoId: "0123456789_",
      status: "SAVED", provenance: "CAPTURED" });
    expect(await db.source.count({ where })).toBe(before + 1);
    expect(await db.source.findFirst({ where: { ...where, id: first.id } })).toMatchObject({ kind: "RESOURCE" });
    await expect(alice.capture("RESOURCE", key, { ...resource, annotation: "new" })).rejects.toBeInstanceOf(CaptureConflict);
    await expect(alice.capture("NOTE", key, body)).rejects.toBeInstanceOf(CaptureConflict);
    expect((await alice.capture("RESOURCE", randomUUID(), resource)).id).not.toBe(first.id);
    await alice.changeStatus(first.id, "STUDIED");
    await alice.changeStatus(first.id, "STUDIED");
    expect(await save()).toEqual(first);
    const items = await alice.resources(new URLSearchParams("status=STUDIED&category=LEARNING_MATERIAL&limit=1"));
    expect(items).toMatchObject([{ id: first.id, provenance: "CAPTURED", statusProvenance: "SELF_REPORTED" }]);
    expect(await db.learningStatusChange.findMany({ where: { ...where, resourceId: first.id } }))
      .toMatchObject([{ previousStatus: "SAVED", newStatus: "STUDIED" }]);
    expect((await bob.resources(new URLSearchParams())).some(x => x.id === first.id)).toBe(false);
    await expect(bob.resource(first.id)).rejects.toThrow("Record unavailable");
    expect((await bob.capture("RESOURCE", key, resource)).id).not.toBe(first.id);
  });

  it("retains self-report on return to SAVED and records concurrent identical writes once", async () => {
    const key = randomUUID();
    const save = () => alice.capture("RESOURCE", key, resource);
    const first = await save();
    const { id } = first;
    const where = { ownerId: a, resourceId: id };
    const current = async () => (await alice.resources(new URLSearchParams())).find(row => row.id === id);
    expect(await current()).toMatchObject({ status: "SAVED", statusProvenance: "CAPTURED" });
    await Promise.all([alice.changeStatus(id, "IN_PROGRESS"), alice.changeStatus(id, "IN_PROGRESS")]);
    expect(await db.learningStatusChange.count({ where })).toBe(1);
    expect(await current()).toMatchObject({ status: "IN_PROGRESS", statusProvenance: "SELF_REPORTED" });
    await alice.changeStatus(id, "SAVED");
    expect(await db.learningStatusChange.count({ where })).toBe(2);
    expect(await current()).toMatchObject({ status: "SAVED", provenance: "CAPTURED", statusProvenance: "SELF_REPORTED" });
    expect(await current()).not.toHaveProperty("_count");
    expect(await save()).toEqual(first);
  });

  it.each(["RESOURCE", "NOTE"] as const)("serializes conflicting resource and %s requests", async kind => {
    const key = randomUUID();
    const where = { ownerId: b };
    const before = await db.source.count({ where });
    const attempts = [
      () => bob.capture("RESOURCE", key, resource),
      () => bob.capture(kind, key, kind === "NOTE" ? body : { ...resource, title: "Other" }),
    ];
    const results = await Promise.allSettled(attempts.map(run => run()));
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    for (const [i, result] of results.entries()) {
      if (result.status === "fulfilled") await expect(attempts[i]()).resolves.toEqual(result.value);
      else {
        expect(result.reason).toBeInstanceOf(CaptureConflict);
        await expect(attempts[i]()).rejects.toBeInstanceOf(CaptureConflict);
      }
    }
    expect(await db.source.count({ where })).toBe(before + 1);
  });

  it("creates one self-reported note per key and isolates both lists", async () => {
    const key = randomUUID();
    const start = Date.now();
    const save = () => alice.capture("NOTE", key, body);
    const [one, two] = await Promise.all([save(), save()]);
    expect(one).toEqual(two);
    expect(await save()).toEqual(one);
    expect(one).toMatchObject({ provenance: "SELF_REPORTED", text: body.text.trim() });
    expect(await db.source.findFirst({ where: { ownerId: a, id: one.id } })).toMatchObject({ kind: "NOTE" });
    const notes = await alice.notes(new URLSearchParams());
    expect(notes.filter(n => n.id === one.id)).toHaveLength(1);
    expect(+notes[0].occurredAt).toBeGreaterThanOrEqual(start);
    expect((await bob.notes(new URLSearchParams())).some(n => n.id === one.id)).toBe(false);
    expect((await bob.capture("NOTE", key, body)).id).not.toBe(one.id);
    await expect(alice.capture("NOTE", key, { text: "different" })).rejects.toBeInstanceOf(CaptureConflict);
  });

  it("rolls back parent and retry reservation on a detail constraint failure", async () => {
    const faulty = db.$extends({ query: { workNote: { create({ args, query }) {
      args.data.text = " ";
      return query(args);
    } } } });
    const key = randomUUID();
    const where = { ownerId: a };
    const before = await db.source.count({ where });
    const records = ownedRecords(faulty as unknown as typeof db, { userId: a });
    // Check PostgreSQL's check_violation rather than Prisma's generic wrapper.
    await expect(records.capture("NOTE", key, body)).rejects.toThrow(/23514/);
    expect(await db.source.count({ where })).toBe(before);
    await expect(alice.capture("NOTE", key, body)).resolves.toMatchObject({ text: body.text.trim() });
  });

  it("rolls back a failed resource detail and its reservation", async () => {
    const faulty = db.$extends({ query: { learningResource: { create({ args, query }) {
      args.data.kind = "NOTE";
      return query(args);
    } } } });
    const key = randomUUID();
    const where = { ownerId: a };
    const before = await db.source.count({ where });
    const records = ownedRecords(faulty as unknown as typeof db, { userId: a });
    await expect(records.capture("RESOURCE", key, resource)).rejects.toThrow(/23514/);
    expect(await db.source.count({ where })).toBe(before);
    await expect(alice.capture("RESOURCE", key, resource)).resolves.toMatchObject({ status: "SAVED" });
  });

  it("enforces signed sessions, origin, validation and indistinguishable HTTP misses", async () => {
    const origin = "https://identity.example.test";
    const ctx = await auth.$context;
    const headers = new Headers({ origin, "content-type": "application/json" });
    const request = (method: string, input?: unknown) => new Request(origin + "/api/resources", {
      method, headers, body: JSON.stringify(input),
    });
    const patch = (id: string) => PATCH(request("PATCH", { status: "STUDIED" }), { params: Promise.resolve({ id }) });
    vi.mocked(identityRuntime).mockReturnValue({ origin, db, auth });
    vi.mocked(nextHeaders).mockResolvedValue(headers as Awaited<ReturnType<typeof nextHeaders>>);
    for (const response of [await resources.GET(request("GET")), await notes.GET(request("GET")),
      await resources.POST(request("POST", resource)), await notes.POST(request("POST", body)), await patch(resourceB)]) {
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    const session = await ctx.internalAdapter.createSession(a);
    try {
      const value = session.token + "." + await makeSignature(session.token, ctx.secret);
      headers.set("cookie", ctx.authCookies.sessionToken.name + "=" + encodeURIComponent(value));
      const foreign = await patch(resourceB);
      const missing = await patch(randomUUID());
      expect([foreign.status, missing.status]).toEqual([404, 404]);
      expect(await foreign.text()).toEqual(await missing.text());
      expect((await notes.POST(request("POST", body))).status).toBe(400);
      headers.set("Idempotency-Key", randomUUID());
      const saved = await notes.POST(request("POST", body));
      expect(saved.status).toBe(201);
      expect(await saved.json()).not.toHaveProperty("ownerId");
      expect((await notes.POST(request("POST", { text: "changed" }))).status).toBe(409);
      expect((await notes.GET(request("GET"))).status).toBe(200);
      headers.set("Idempotency-Key", randomUUID());
      const result = await resources.POST(request("POST", resource));
      expect(result.status).toBe(201);
      expect((await patch((await result.json()).id)).status).toBe(200);
      headers.set("origin", "https://other.example.test");
      expect((await resources.POST(request("POST", resource))).status).toBe(403);
    } finally {
      await ctx.internalAdapter.deleteSession(session.token);
    }
  });
});

describe("database sessions", () => {
  it("stores a digest, checks a signed session, disabled accounts and revocation", async () => {
    const ctx = await auth.$context;
    const session = await ctx.internalAdapter.createSession(a);
    const persisted = await db.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(persisted.token === fingerprint(session.token)).toBe(true);
    const value = session.token + "." + await makeSignature(session.token, ctx.secret);
    const cookie = ctx.authCookies.sessionToken.name + "=" + encodeURIComponent(value);
    const headers = new Headers({ cookie, "x-user-id": b });
    await expect(verifySession(db, auth, new Headers())).rejects.toThrow("Unauthorized");
    await expect(verifySession(db, auth, new Headers({ cookie: cookie + "x" }))).rejects.toThrow("Unauthorized");
    expect(await verifySession(db, auth, headers)).toEqual({ userId: a });
    await db.user.update({ where: { id: a }, data: { disabledAt: new Date() } });
    await expect(verifySession(db, auth, headers)).rejects.toThrow("Unauthorized");
    await db.user.update({ where: { id: a }, data: { disabledAt: null } });
    await ctx.internalAdapter.deleteSession(session.token);
    await expect(verifySession(db, auth, headers)).rejects.toThrow("Unauthorized");
    expect(await db.session.count({ where: { userId: a } })).toBe(0);
    const expired = await ctx.internalAdapter.createSession(a);
    await db.session.update({ where: { id: expired.id }, data: { expiresAt: new Date(0) } });
    const signed = expired.token + "." + await makeSignature(expired.token, ctx.secret);
    const stale = ctx.authCookies.sessionToken.name + "=" + encodeURIComponent(signed);
    await expect(verifySession(db, auth, new Headers({ cookie: stale }))).rejects.toThrow("Unauthorized");
  });
});

const owner = { userId: a, providerId: "github" };
const grant = () => ({
  accessToken: fresh(), refreshToken: fresh(),
  accessTokenExpiresAt: new Date(Date.now() + 8 * 3600_000),
  refreshTokenExpiresAt: new Date(Date.now() + 86400_000),
});
async function seedExpired() {
  const data = grant();
  await db.account.updateMany({ where: owner, data: {
    ...data, accessTokenExpiresAt: new Date(0),
    accessToken: await symmetricEncrypt({ key, data: data.accessToken }),
    refreshToken: await symmetricEncrypt({ key, data: data.refreshToken }),
  } });
}
const stored = () => db.account.findFirstOrThrow({ where: owner });

describe("synthetic credential custody", () => {
  it("refuses plaintext and permits only one exchange for concurrent refresh", async () => {
    await expect(db.account.updateMany({ where: owner, data: grant() })).rejects.toThrow();
    await seedExpired();
    const replacement = grant();
    const exchange = vi.fn(async () => replacement);
    const revoke = vi.fn(async () => {});
    const service = credentialCustody(db, { userId: a }, key, { exchange, revoke });
    const results = await Promise.all([service.refreshIfNeeded(), service.refreshIfNeeded()]);
    expect(results).toContain("current");
    expect(exchange).toHaveBeenCalledTimes(1);
    const row = await stored();
    expect(await symmetricDecrypt({ key, data: row.refreshToken! }) === replacement.refreshToken).toBe(true);
    expect(await symmetricDecrypt({ key, data: row.accessToken! }) === replacement.accessToken).toBe(true);
    expect(await service.refreshIfNeeded()).toBe("current");
    expect(exchange).toHaveBeenCalledTimes(1);
    expect(await service.disconnect()).toBe("revoked");
    expect(revoke).toHaveBeenCalledTimes(1);
    expect((await stored()).refreshToken).toBeNull();
  });
  it("does not replay an uncertain exchange and refuses an expired refresh", async () => {
    await seedExpired();
    const exchange = vi.fn(async () => { throw new Error("synthetic"); });
    const service = credentialCustody(db, { userId: a }, key, { exchange, revoke: async () => {} });
    expect(await service.refreshIfNeeded()).toBe("reconnect");
    expect(await service.refreshIfNeeded()).toBe("reconnect");
    await seedExpired();
    await db.account.updateMany({ where: owner, data: { refreshTokenExpiresAt: new Date(0) } });
    expect(await service.refreshIfNeeded()).toBe("reconnect");
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("quarantines a grant when the database loses the replacement acknowledgment", async () => {
    await seedExpired();
    const unreliable = db.$extends({ query: { account: {
      async updateMany({ args, query }) {
        const result = await query(args);
        if (typeof args.data.refreshToken === "string") throw new Error("lost acknowledgment");
        return result;
      },
    } } });
    const revoke = vi.fn(async () => {});
    const service = credentialCustody(unreliable as unknown as typeof db, { userId: a }, key, {
      exchange: async () => grant(), revoke,
    });
    expect(await service.refreshIfNeeded()).toBe("reconnect");
    expect((await stored()).refreshToken).toBeNull();
    expect(revoke).toHaveBeenCalledTimes(1);
  });
  it("cannot restore a remotely refreshed grant after concurrent disconnect", async () => {
    await seedExpired();
    const revoke = vi.fn(async () => {});
    const service = credentialCustody(db, { userId: a }, key, {
      async exchange() {
        await service.disconnect();
        return grant();
      }, revoke,
    });
    expect(await service.refreshIfNeeded()).toBe("reconnect");
    expect(revoke).toHaveBeenCalledTimes(1);
    expect((await stored()).refreshToken).toBeNull();
  });
});

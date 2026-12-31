import "dotenv/config";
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

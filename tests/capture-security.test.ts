import { createHash, createHmac, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { captureDigest } from "../src/server/capture-digest";
import { captures } from "../src/server/captures";
import { CaptureConflict } from "../src/modules/learning/capture";
import { POST } from "../src/app/api/resources/route";
import { PATCH } from "../src/app/api/resources/[id]/status/route";

vi.mock("server-only", () => ({}));
const { write, origin } = vi.hoisted(() => ({ write: vi.fn(), origin: "https://capture.example.test" }));
vi.mock("../src/server/dal", () => ({ privateData: async () => ({ capture: write, changeStatus: write }) }));
vi.mock("../src/server/identity/runtime", () => ({ identityRuntime: () => ({ origin }) }));

describe("request proofs", () => {
  const old = randomBytes(32).toString("hex");
  const next = randomBytes(32).toString("hex");
  const config = { CAPTURE_HMAC_KEYS: "v2:" + next + ",v1:" + old };
  it("signs with the active version and verifies retained keys", () => {
    const proof = captureDigest("one", config);
    expect(proof.current).toBe("v2:" + createHmac("sha256", Buffer.from(next, "hex")).update("one").digest("hex"));
    const previous = captureDigest("one", { CAPTURE_HMAC_KEYS: "v1:" + old }).current;
    proof.verify(previous);
    expect(() => captureDigest("two", config).verify(previous)).toThrow(CaptureConflict);
    expect(() => proof.verify("v9:" + previous.slice(3))).toThrow("unavailable");
  });
  it("rejects unversioned digests even for matching content", () => {
    const legacy = createHash("sha256").update("one").digest("hex");
    const proof = captureDigest("one", config);
    expect(() => proof.verify(legacy)).toThrow("unavailable");
    expect(() => proof.verify(proof.current.slice(3))).toThrow("unavailable");
    expect(() => captureDigest("one", config).verify("v2:broken")).toThrow("unavailable");
  });
  it("fails closed on missing, ambiguous or reused secrets", () => {
    for (const env of [{}, { CAPTURE_HMAC_KEYS: "invalid" }, { ...config, GITHUB_APP_CLIENT_SECRET: old },
      { ...config, BETTER_AUTH_SECRETS: "1:" + next }, { CAPTURE_HMAC_KEYS: "v1:" + old + ",v1:" + next }])
      expect(() => captureDigest("one", env)).toThrow("unavailable");
  });
});

it("distinguishes initial SAVED from a return to SAVED without leaking history counts", async () => {
  const findMany = vi.fn().mockResolvedValue([0, 2].map(changes => ({ status: "SAVED", _count: { changes } })));
  const db = { learningResource: { findMany } } as unknown as PrismaClient;
  const rows = await captures(db, "fixture").resources(new URLSearchParams());
  expect(rows.map(r => r.statusProvenance)).toEqual(["CAPTURED", "SELF_REPORTED"]);
  expect(rows[1]).not.toHaveProperty("_count");
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ ownerId: "fixture" }) }));
});

describe("HTTP boundary", () => {
  const submit = (body: string | Uint8Array<ArrayBuffer>, from = origin, type = "application/json", query = "") =>
    POST(new Request(origin + "/api/resources" + query, { method: "POST", body,
      headers: { ...(from && { origin: from }), "content-type": type, "Idempotency-Key": "fixture" } }));
  it("rejects bad origins, media types, encodings, body sizes and write queries before persistence", async () => {
    write.mockClear();
    const patch = PATCH(new Request(origin + "/api/resources/example/status?extra=1", {
      method: "PATCH", headers: { origin, "content-type": "application/json" }, body: '{"status":"SAVED"}',
    }), { params: Promise.resolve({ id: "example" }) });
    const responses = await Promise.all([submit("{}", ""), submit("{}", "https://other.example.test"),
      submit("{}", origin, "text/plain"), submit("{"), submit(new Uint8Array([255])),
      submit(" ".repeat(131071) + "{}"), submit("{}", origin, "application/json", "?extra=1"), patch]);
    expect(responses.map(r => r.status)).toEqual([403, 403, 400, 400, 400, 400, 400, 400]);
    for (const r of responses) expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(write).not.toHaveBeenCalled();
  });
  it("allows exactly 128 KiB and suppresses service error details", async () => {
    write.mockResolvedValueOnce({ id: "example" }).mockRejectedValueOnce(new Error("private fixture"));
    const success = await submit(" ".repeat(131070) + "{}");
    expect(success.status).toBe(201);
    expect(success.headers.get("cache-control")).toBe("private, no-store");
    const failure = await submit("{}");
    expect(failure.status).toBe(503);
    expect(await failure.json()).toEqual({ error: "Unavailable" });
  });
});

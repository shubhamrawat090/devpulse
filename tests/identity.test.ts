import { randomBytes } from "node:crypto";
import type { GithubProfile } from "better-auth/social-providers";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDatabase } from "../src/server/database";
import { authConfig } from "../src/server/identity/config";
import { createAuth, githubIdentity } from "../src/server/identity/auth";
import { GET, POST } from "../src/app/api/auth/[...path]/route";
import { privateData } from "../src/server/dal";

vi.mock("server-only", () => ({}));
const fresh = () => randomBytes(32).toString("base64url");
const env = {
  BETTER_AUTH_URL: "https://identity.example.test",
  BETTER_AUTH_SECRETS: "2:" + fresh() + ",1:" + fresh(),
  GITHUB_APP_CLIENT_ID: "synthetic",
  GITHUB_APP_CLIENT_SECRET: fresh(),
};

afterEach(() => vi.unstubAllEnvs());

describe("GitHub-only identity", () => {
  it("rejects incomplete, weak, conflicting or insecure settings", () => {
    expect(authConfig(env)).toBeTruthy();
    for (const name of Object.keys(env)) expect(authConfig({ ...env, [name]: "" })).toBeNull();
    for (const origin of ["http://example.test", "https://example.test/path", "invalid"])
      expect(authConfig({ ...env, BETTER_AUTH_URL: origin })).toBeNull();
    expect(authConfig({ ...env, BETTER_AUTH_SECRETS: "1:short" })).toBeNull();
    expect(authConfig({ ...env, AUTH_SECRET: fresh() })).toBeNull();
  });

  it("fails closed without configuration, including private data access", async () => {
    vi.stubEnv("GITHUB_APP_CLIENT_ID", "");
    const result = await GET(new Request(env.BETTER_AUTH_URL + "/api/auth/get-session"));
    expect(result.status).toBe(503);
    expect(result.headers.get("cache-control")).toContain("no-store");
    await expect(privateData()).rejects.toThrow("Unauthorized");
  });

  it("blocks token endpoints and cross-origin mutations before database access", async () => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    vi.stubEnv("DATABASE_URL", "postgresql://test@localhost/unused");
    const bad = await POST(new Request(env.BETTER_AUTH_URL + "/api/auth/sign-in/social", {
      method: "POST", headers: { origin: "https://other.example.test" },
    }));
    expect(bad.status).toBe(403);
    const blocked = await GET(new Request(env.BETTER_AUTH_URL + "/api/auth/get-access-token"));
    expect(blocked.status).toBe(404);
  });

  it("requires a numeric subject and verified primary, even if the public email differs", () => {
    const profile = { id: "102", login: "fixture", email: null } as GithubProfile;
    const entry = { primary: true, verified: true, email: "private@example.test" };
    expect(githubIdentity(profile, [entry])?.user.email).toBe(entry.email);
    expect(githubIdentity({ ...profile, id: "login" }, [entry])).toBeNull();
    expect(githubIdentity(profile, [])).toBeNull();
    expect(githubIdentity(profile, [{ ...entry, verified: false }])).toBeNull();
    expect(githubIdentity(profile, [{ ...entry, primary: false }])).toBeNull();
  });

  it("generates only App offline_access with state, S256 and secure cookies", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://test@localhost/unused");
    const db = createDatabase();
    try {
      const auth = createAuth(db, authConfig(env)!);
      const ctx = await auth.$context;
      const [github] = ctx.socialProviders;
      expect(ctx.socialProviders.map(p => p.id)).toEqual(["github"]);
      const state = fresh();
      const url = await github.createAuthorizationURL({
        state, codeVerifier: fresh(), redirectURI: env.BETTER_AUTH_URL + "/api/auth/callback/github",
      });
      expect(url.searchParams.get("scope")).toBe("offline_access");
      expect(url.searchParams.get("state")).toBe(state);
      expect(url.searchParams.get("code_challenge_method")).toBe("S256");
      expect(url.searchParams.has("code_challenge")).toBe(true);
      expect(ctx.authCookies.sessionToken.attributes).toMatchObject({
        secure: true, httpOnly: true, sameSite: "lax",
      });
      expect(auth.options.account?.accountLinking?.enabled).toBe(false);
      expect(auth.options.account?.encryptOAuthTokens).toBe(true);
      await expect(github.refreshAccessToken!(fresh())).rejects.toThrow("Coordinated");
    } finally { await db.$disconnect(); }
  });

  it("authenticates ciphertext, uses a fresh nonce and supports key rotation", async () => {
    const keys = new Map([[1, fresh()], [2, fresh()]]);
    const old = { keys, currentVersion: 1 };
    const current = { keys, currentVersion: 2 };
    const data = fresh();
    const cipher = await symmetricEncrypt({ key: old, data });
    expect(cipher !== data && cipher.startsWith("$ba$1$")).toBe(true);
    expect(await symmetricEncrypt({ key: old, data }) !== cipher).toBe(true);
    expect(await symmetricDecrypt({ key: current, data: cipher }) === data).toBe(true);
    await expect(symmetricDecrypt({ key: current, data: cipher.slice(0, -2) })).rejects.toThrow();
    await expect(symmetricDecrypt({ key: { keys: new Map([[1, fresh()]]), currentVersion: 1 },
      data: cipher })).rejects.toThrow();
  });
});

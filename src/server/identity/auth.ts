import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import type { GithubProfile } from "better-auth/social-providers";
import type { PrismaClient } from "@prisma/client";
import type { AuthConfig } from "./config";
import { sessionStore } from "./session-store";

// Ignore public email entirely. A private verified primary is acceptable.
export function githubIdentity(profile: GithubProfile, emails: unknown) {
  const id = Number(profile?.id);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== String(profile.id) ||
      !Array.isArray(emails)) return null;
  const email = emails.find(e => e?.primary === true && e?.verified === true)?.email;
  if (typeof email !== "string" || !/^[^@\s]+@[^@\s]+$/.test(email)) return null;
  return {
    user: { name: profile.name || profile.login, email, emailVerified: true },
    data: profile,
  };
}

export function createAuth(db: PrismaClient, config: AuthConfig) {
  return betterAuth({
    baseURL: config.origin,
    trustedOrigins: [config.origin],
    secrets: config.secrets,
    logger: { disabled: true },
    database: prismaAdapter(sessionStore(db), { provider: "postgresql", transaction: true }),
    emailAndPassword: { enabled: false },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    advanced: {
      useSecureCookies: true,
      defaultCookieAttributes: { secure: true, httpOnly: true, sameSite: "lax", path: "/" },
      disableCSRFCheck: false,
      disableOriginCheck: false,
    },
    verification: { storeIdentifier: "hashed" },
    account: {
      encryptOAuthTokens: true,
      storeAccountCookie: false,
      storeStateStrategy: "database",
      accountLinking: { enabled: false, disableImplicitLinking: true },
    },
    socialProviders: {
      github: {
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        disableDefaultScope: true,
        scope: ["offline_access"],
        // The generic token endpoints cannot provide our durable rotation fence.
        async refreshAccessToken() { throw new Error("Coordinated refresh required"); },
        async getUserInfo(tokens) {
          if (!tokens.accessToken || !tokens.refreshToken || tokens.idToken ||
              !tokens.accessTokenExpiresAt || !tokens.refreshTokenExpiresAt ||
              !(tokens.accessTokenExpiresAt.getTime() > Date.now()) ||
              !(tokens.refreshTokenExpiresAt.getTime() > Date.now())) return null;
          async function read(path: string) {
            const response = await fetch("https://api.github.com" + path, {
              headers: { Authorization: "Bearer " + tokens.accessToken, "User-Agent": "DevPulse" },
              redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
            });
            if (!response.ok) throw new Error("Identity unavailable");
            return response.json();
          }
          try {
            return githubIdentity(await read("/user"), await read("/user/emails"));
          } catch {
            return null;
          }
        },
      },
    },
  });
}

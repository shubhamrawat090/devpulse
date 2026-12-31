import "server-only";
import type { PrismaClient } from "@prisma/client";
import { symmetricDecrypt, symmetricEncrypt, type SecretConfig } from "better-auth/crypto";
import type { Actor } from "./actor";

type Grant = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: Date;
  refreshTokenExpiresAt: Date;
};

// Internal port only. Never expose this object as a server action or response.
export type GitHubGrantPort = {
  exchange: (refresh: string) => Promise<Grant>;
  revoke: (access: string) => Promise<void>;
};

const clear = {
  refreshToken: null, accessToken: null,
  accessTokenExpiresAt: null, refreshTokenExpiresAt: null,
  credentialEpoch: { increment: 1 },
};

export function credentialCustody(
  db: PrismaClient, actor: Actor, key: SecretConfig, remote: GitHubGrantPort,
) {
  if (typeof actor?.userId !== "string" || !actor.userId) throw new Error("Unauthorized");
  const owner = { providerId: "github", userId: actor.userId };
  const decrypt = (data: string) => symmetricDecrypt({ key, data });
  const encrypt = (data: string) => symmetricEncrypt({ key, data });

  return {
    async refreshIfNeeded(): Promise<"current" | "changed" | "reconnect"> {
      const account = await db.account.findFirst({ where: owner });
      if (!account?.refreshToken || !account.accessToken ||
          !account.refreshTokenExpiresAt || account.refreshTokenExpiresAt.getTime() <= Date.now())
        return "reconnect";
      if (account.accessTokenExpiresAt && account.accessTokenExpiresAt.getTime() > Date.now() + 60_000)
        return "current";

      // Consume the old pair durably BEFORE remote I/O. Only the winner can
      // exchange. A crash leaves no replayable refresh token in the database.
      const { id, credentialEpoch, refreshToken } = account;
      const claim = await db.account.updateMany({
        where: { ...owner, id, credentialEpoch, refreshToken }, data: clear,
      });
      if (claim.count !== 1) return "changed";

      let next: Grant | undefined;
      let replacement: string | undefined;
      try {
        const old = await decrypt(refreshToken);
        next = await remote.exchange(old);
        if (!next.accessToken || !next.refreshToken || next.refreshToken === old ||
            !(next.accessTokenExpiresAt.getTime() > Date.now()) ||
            !(next.refreshTokenExpiresAt.getTime() > Date.now())) throw new Error("Invalid grant");
        replacement = await encrypt(next.refreshToken);
        const stored = await db.account.updateMany({
          where: { ...owner, id, credentialEpoch: credentialEpoch + 1, refreshToken: null },
          data: {
            accessToken: await encrypt(next.accessToken),
            refreshToken: replacement,
            accessTokenExpiresAt: next.accessTokenExpiresAt,
            refreshTokenExpiresAt: next.refreshTokenExpiresAt,
          },
        });
        if (stored.count === 1) return "current";
      } catch {
        // The write may have committed before its acknowledgement was lost.
        // Invalidate only our exact replacement, never a subsequent sign-in.
        if (replacement) {
          await db.account.updateMany({
            where: { ...owner, id, credentialEpoch: credentialEpoch + 1, refreshToken: replacement },
            data: clear,
          }).catch(() => undefined);
        }
      }
      if (next?.accessToken) await remote.revoke(next.accessToken).catch(() => undefined);
      return "reconnect";
    },

    async disconnect() {
      // Serialize local deletion with concurrent refresh. Retain the stable
      // identity binding, not the credentials. Revoke outside the transaction.
      const encrypted = await db.$transaction(async tx => {
        const [row] = await tx.$queryRaw<{ accessToken: string | null }[]>
          `SELECT "accessToken" FROM "Account"
           WHERE "userId" = ${owner.userId} AND "providerId" = 'github' FOR UPDATE`;
        if (row) await tx.account.updateMany({ where: owner, data: clear });
        return row?.accessToken;
      });
      if (!encrypted) return "unconfirmed";
      try {
        await remote.revoke(await decrypt(encrypted));
        return "revoked";
      } catch {
        return "unconfirmed";
      }
    },
  };
}

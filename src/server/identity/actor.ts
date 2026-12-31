import "server-only";
import { headers } from "next/headers";
import { identityRuntime } from "./runtime";
import type { createAuth } from "./auth";
import type { PrismaClient } from "@prisma/client";

export type Actor = Readonly<{ userId: string }>;

// Internal boundary for server requests. Never deserialize an actor from a body.
export async function verifySession(
  db: PrismaClient, auth: ReturnType<typeof createAuth>, requestHeaders: Headers,
): Promise<Actor> {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session || session.session.userId !== session.user.id ||
      session.session.expiresAt.getTime() <= Date.now()) throw new Error("Unauthorized");
  const user = await db.user.findFirst({
    where: {
      id: session.user.id, disabledAt: null, emailVerified: true,
      accounts: { some: { providerId: "github" } },
    },
    select: { id: true },
  });
  if (!user) throw new Error("Unauthorized");
  return Object.freeze({ userId: user.id });
}

export async function currentActor(): Promise<Actor> {
  const runtime = identityRuntime();
  if (!runtime) throw new Error("Unauthorized");
  return verifySession(runtime.db, runtime.auth, await headers());
}

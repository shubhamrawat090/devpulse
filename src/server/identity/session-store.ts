import "server-only";
import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// Better Auth expects to receive the original opaque token for the current
// request. Only hash session write/filter values, never selection flags.
export function sessionStore(db: PrismaClient) {
  return db.$extends({
    query: {
      session: {
        async $allOperations({ args, query }) {
          const originals = new Map<string, string>();
          function transform(value: unknown, field = ""): unknown {
            if (typeof value === "string" && field === "token") {
              const hash = digest(value);
              originals.set(hash, value);
              return hash;
            }
            if (Array.isArray(value)) return value.map(v => transform(v, field));
            if (!value || typeof value !== "object" || value instanceof Date) return value;
            return Object.fromEntries(Object.entries(value).map(([key, v]) =>
              [key, transform(v, field === "token" ? field : key)]));
          }

          const input = { ...args };
          for (const key of ["data", "where", "create", "update"] as const) {
            if (key in input) Object.assign(input, { [key]: transform(Reflect.get(input, key)) });
          }
          const result = await query(input);
          for (const row of Array.isArray(result) ? result : [result]) {
            if (row && typeof row === "object" && "token" in row && typeof row.token === "string") {
              row.token = originals.get(row.token) ?? row.token;
            }
          }
          return result;
        },
      },
    },
  });
}

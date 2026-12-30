import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { databaseUrl } from "./env.ts";

export function createDatabase() {
  const adapter = new PrismaPg({
    connectionString: databaseUrl(process.env),
    connectionTimeoutMillis: 10000,
    max: 3,
  });
  return new PrismaClient({ adapter });
}

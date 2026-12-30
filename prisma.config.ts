import "dotenv/config";
import { defineConfig } from "prisma/config";
import { databaseUrl } from "./src/server/env";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Client generation needs no database or secrets.
    url: process.argv.includes("generate") ? undefined : databaseUrl(process.env, "migration"),
  },
});

import "server-only";
import { createDatabase } from "../database";
import { createAuth } from "./auth";
import { authConfig } from "./config";

function initialize() {
  const config = authConfig(process.env);
  if (!config) return null;
  const db = createDatabase();
  return { db, auth: createAuth(db, config), origin: config.origin };
}

let runtime: ReturnType<typeof initialize>;
export function identityRuntime() {
  return runtime ??= initialize();
}

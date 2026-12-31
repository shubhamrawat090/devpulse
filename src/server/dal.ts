import "server-only";
import { currentActor } from "./identity/actor";
import { identityRuntime } from "./identity/runtime";
import { ownedRecords } from "./private-records";

// Request-scoped only. headers() in currentActor opts the request into dynamic
// rendering. Private HTTP handlers must also send Cache-Control: private, no-store.
export async function privateData() {
  const actor = await currentActor();
  const runtime = identityRuntime();
  if (!runtime) throw new Error("Unauthorized");
  return ownedRecords(runtime.db, actor);
}

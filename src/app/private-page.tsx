import { currentActor } from "../server/identity/actor";
import { identityRuntime } from "../server/identity/runtime";
import { Gate, Workspace, type Destination } from "./workspace";

async function access(): Promise<"unavailable" | "login" | "error" | "verified"> {
  try {
    if (!identityRuntime()) return "unavailable";
    await currentActor();
    return "verified";
  } catch (error) {
    return error instanceof Error && error.message === "Unauthorized" ? "login" : "error";
  }
}

export async function PrivatePage({ active }: { active: Destination }) {
  const state = await access();
  return state === "verified" ? <Workspace active={active}/> : <Gate state={state}/>;
}

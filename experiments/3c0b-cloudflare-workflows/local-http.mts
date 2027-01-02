import { SyntheticWorkflow, type Env } from "./worker.mjs";

export { SyntheticWorkflow };

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function identified(error: unknown, code: string) {
  return error instanceof Error && error.message.includes("(" + code + ")");
}

// Miniflare checks existence separately from creation. Share only the pending
// dispatch in this local isolate, never a request-bound instance or response.
const starting = new Map<string, Promise<void>>();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = /^\/runs\/(synthetic-(normal|retry|fail)-[0-9]{1,8})$/.exec(url.pathname);
    if (!match) return reply({ error: "Unknown synthetic route" }, 404);
    if (!["GET", "POST"].includes(request.method)) return reply({ error: "Use GET or POST" }, 405);
    if (url.search || request.headers.has("Origin") ||
      (request.body && !(await request.body.getReader().read()).done)) {
      return reply({ error: "Local CLI requests only. No payload or query." }, 400);
    }
    // Mode is part of the ID so a retry cannot change the synthetic input.
    const [, id, mode] = match;
    const failures = mode === "normal" ? 0 : mode === "retry" ? 1 : SyntheticWorkflow.retryLimit + 1;
    const start = request.method === "POST";
    if (start) {
      const pending = starting.get(id);
      try {
        if (pending) {
          await pending;
        } else {
          const dispatch = env.SPIKE.create({ id, params: { failures } }).then(() => {});
          starting.set(id, dispatch);
          try {
            await dispatch;
            return reply({ id, disposition: "created" }, 202);
          } finally {
            starting.delete(id);
          }
        }
      } catch (error) {
        if (!identified(error, "instance.already_exists")) {
          return reply({ id, error: "Creation unconfirmed. Check this ID before retrying." }, 503);
        }
      }
    }
    try {
      const instance = await env.SPIKE.get(id);
      const { status, output } = await instance.status();
      return reply({
        id, status, disposition: start ? "existing" : "lookup",
        output: status === "complete" ? output : undefined,
        error: status === "errored" ? "Synthetic step failed" : undefined,
      });
    } catch (error) {
      if (!start && identified(error, "instance.not_found")) return reply({ id, error: "Not found" }, 404);
      return reply({ id, error: "Status unconfirmed" }, 503);
    }
  },
} satisfies ExportedHandler<Env>;

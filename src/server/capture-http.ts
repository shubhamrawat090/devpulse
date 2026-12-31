import "server-only";
import { CaptureConflict, InvalidCapture, statusInput } from "../modules/learning/capture";
import { privateData } from "./dal";
import { identityRuntime } from "./identity/runtime";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function payload(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
    || !request.body) throw new InvalidCapture();
  const reader = request.body.getReader();
  const chunks = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 131072) {
      await reader.cancel();
      throw new InvalidCapture();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new InvalidCapture();
  }
}

export async function captureRequest(request: Request, operation: "RESOURCE" | "NOTE" | "STATUS", id?: string) {
  try {
    const data = await privateData();
    const url = new URL(request.url);
    const origin = identityRuntime()?.origin;
    if (url.origin !== origin || (request.method !== "GET" && request.headers.get("origin") !== origin)) {
      return reply({ error: "Forbidden" }, 403);
    }
    if (request.method === "GET") {
      const items = operation === "RESOURCE"
        ? await data.resources(url.searchParams) : await data.notes(url.searchParams);
      return reply({ items });
    }
    if (url.search) throw new InvalidCapture();
    const input = await payload(request);
    if (operation === "STATUS") {
      if (!id || id.length > 128 || id.includes("\0")) return reply({ error: "Not found" }, 404);
      const status = statusInput(input);
      await data.changeStatus(id, status);
      return reply({ id, status });
    }
    return reply(await data.capture(operation, request.headers.get("Idempotency-Key"), input), 201);
  } catch (error) {
    if (error instanceof InvalidCapture) return reply({ error: "Invalid request" }, 400);
    if (error instanceof CaptureConflict) return reply({ error: "Key conflict" }, 409);
    if (error instanceof Error && error.message === "Unauthorized") return reply({ error: "Unauthorized" }, 401);
    if (error instanceof Error && error.message === "Record unavailable") return reply({ error: "Not found" }, 404);
    return reply({ error: "Unavailable" }, 503);
  }
}

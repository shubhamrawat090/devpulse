import { identityRuntime } from "../../../../server/identity/runtime";

export const dynamic = "force-dynamic";

function deny(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Never mount the generic access-token, account-link or session JSON endpoints.
async function handle(request: Request) {
  try {
    const runtime = identityRuntime();
    if (!runtime) return deny(503);
    const url = new URL(request.url);
    const { origin, auth } = runtime;
    if (url.origin !== origin) return deny(403);

    let input: Request;
    if (request.method === "POST") {
      if (request.headers.get("origin") !== origin) return deny(403);
      const login = url.pathname === "/api/auth/sign-in/social";
      if (!login && url.pathname !== "/api/auth/sign-out") return deny(404);
      const headers = new Headers(request.headers);
      headers.delete("content-length");
      headers.set("content-type", "application/json");
      input = new Request(origin + url.pathname, {
        method: "POST", headers,
        body: JSON.stringify(login ? { provider: "github", callbackURL: origin + "/" } : {}),
      });
    } else {
      if (url.pathname !== "/api/auth/callback/github") return deny(404);
      input = request;
    }
    const response = await auth.handler(input);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return deny(503);
  }
}

export { handle as GET, handle as POST };

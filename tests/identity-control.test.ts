import { afterEach, expect, it, vi } from "vitest";
import { requestIdentityChange } from "../src/app/identity-control";

const origin = "https://workspace.example.test";
const url = "https://github.com/login/oauth/authorize?client_id=fixture";

function respond(data: unknown) {
  const send = vi.fn().mockResolvedValue(Response.json(data));
  vi.stubGlobal("window", { location: { origin, pathname: "/learning" } });
  vi.stubGlobal("fetch", send);
  return send;
}

afterEach(() => vi.unstubAllGlobals());

it("posts the GitHub provider and same-origin Overview callback from a nested page", async () => {
  const send = respond({ redirect: true, url });
  await expect(requestIdentityChange(false)).resolves.toBe(url);
  expect(send).toHaveBeenCalledWith("/api/auth/sign-in/social", expect.objectContaining({
    method: "POST", credentials: "same-origin", redirect: "error",
    headers: { "Content-Type": "application/json" },
  }));
  expect(JSON.parse(send.mock.calls[0][1].body)).toEqual({ provider: "github", callbackURL: origin + "/" });
});

it.each([null, { url }, { redirect: false, url }, { redirect: true, url: [url] },
  { redirect: true, url: "https://github.com.example.test/login/oauth/authorize" },
  { redirect: true, url: "https://github.com/login" },
  { redirect: true, url: "https://user@github.com/login/oauth/authorize" },
])("rejects malformed or untrusted sign-in response %#", async data => {
  respond(data);
  await expect(requestIdentityChange(false)).rejects.toThrow();
});

it("keeps sign-out independent of the social provider", async () => {
  const send = respond({ success: true });
  await expect(requestIdentityChange(true)).resolves.toBeNull();
  expect(send).toHaveBeenCalledWith("/api/auth/sign-out", expect.objectContaining({ body: "{}" }));
});

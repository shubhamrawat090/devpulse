import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { LibraryView } from "../src/app/learning/library";
import { initial, loadPage, SignedOut, updateStatus, type Query, type Resource } from "../src/app/learning/resources";
import { captures } from "../src/server/captures";

vi.mock("server-only", () => ({}));
vi.mock("../src/server/capture-digest", () => ({}));

const row: Resource = {
  id: "one", title: "Parsing URLs", originalUrl: "https://example.org/url", domain: "example.org",
  category: "TECHNICAL_REFERENCE", status: "SAVED", savedAt: "2026-12-01T12:00:00Z", annotation: "Read again",
};
const signal = new AbortController().signal;
const view = (props: Partial<React.ComponentProps<typeof LibraryView>>) =>
  renderToStaticMarkup(<LibraryView query={initial} result="loading" change={vi.fn()} navigate={vi.fn()} {...props}/>);
function respond(...responses: Response[]) {
  const fetch = vi.fn();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
afterEach(() => vi.unstubAllGlobals());

it("requests owner-scoped newest saves with a stable tie break and renders that order", async () => {
  const items = [{ ...row, id: "two", title: "Latest", savedAt: "2026-12-02T12:00:00Z" }, row];
  const findMany = vi.fn().mockResolvedValue(items.map(item => ({ ...item, _count: { changes: 0 } })));
  const db = { learningResource: { findMany } } as unknown as Parameters<typeof captures>[0];
  const query: Query = { ...initial, status: "SAVED", category: "TECHNICAL_REFERENCE" };
  vi.stubGlobal("fetch", async (path: string) => Response.json({
    items: await captures(db, "owner").resources(new URL(path, "https://example.org").searchParams),
  }));
  const html = view({ query, result: await loadPage(query, signal) });
  expect(findMany.mock.calls[0][0]).toMatchObject({
    where: { ownerId: "owner", category: query.category, status: query.status },
    orderBy: [{ savedAt: "desc" }, { id: "desc" }],
  });
  expect(html).toMatch(/Latest.*Parsing URLs/s);
  expect(html).toContain('href="https://example.org/url" target="_blank" rel="noopener noreferrer"');
  expect(html).toContain("Read again");
});

it("distinguishes empty account from no matches", async () => {
  const empty = () => Response.json({ items: [] });
  respond(empty(), empty(), Response.json({ items: [row] }));
  expect(view({ result: await loadPage(initial, signal) })).toContain("library is empty");
  const query = { ...initial, status: "STUDIED" } as const;
  const html = view({ query, result: await loadPage(query, signal) });
  expect(html).toContain("No resources match");
  expect(html).toContain("Clear filters");
});

it("shows 20 rows, reserves the next one and disables navigation at the edges", async () => {
  const items = Array.from({ length: 21 }, (_, i) => ({ ...row, id: String(i), title: "Link " + i }));
  const fetch = respond(Response.json({ items }), Response.json({ items: [items[20]] }));
  const first = view({ result: await loadPage(initial, signal) });
  expect(first).toContain("Link 19");
  expect(first).not.toContain("Link 20");
  expect(first).toMatch(/disabled="">Previous.*<button>Next/s);
  const query = { ...initial, page: 2 };
  const last = view({ query, result: await loadPage(query, signal) });
  expect(fetch.mock.calls[1][0]).toContain("limit=21&offset=20");
  expect(last).toMatch(/Link 20.*Page 2 of 2.*disabled="">Next/s);
});

it("requires a matching status acknowledgement and sends only the new status", async () => {
  const fetch = respond(Response.json({ id: row.id, status: "STUDIED" }), Response.json({ id: "other", status: "STUDIED" }));
  expect(await updateStatus(row.id, "STUDIED")).toBe("STUDIED");
  expect(fetch).toHaveBeenCalledWith("/api/resources/one/status", expect.objectContaining({
    method: "PATCH", body: '{"status":"STUDIED"}',
  }));
  await expect(updateStatus(row.id, "STUDIED")).rejects.toThrow();
});

it("locks pending controls and shows the previous choice with retry feedback on failure", async () => {
  const result = { items: [row], more: false, noMatches: false };
  respond(new Response(null, { status: 503 }));
  expect(view({ result, feedback: { id: row.id, state: "pending" } })).toMatch(/disabled="".*Updating/s);
  await expect(updateStatus(row.id, "STUDIED")).rejects.toThrow();
  const html = view({ result, feedback: { id: row.id, state: "failed" } });
  expect(html).toMatch(/aria-label="Status for Parsing URLs"><option value="SAVED" selected="".*Try again/s);
});

it("offers recovery without presenting failed reads as an empty library", async () => {
  respond(new Response(null, { status: 401 }), Response.json({ items: [{ ...row, originalUrl: "javascript:void(0)" }] }));
  expect(view({})).toContain("Loading resources");
  await expect(loadPage(initial, signal)).rejects.toBeInstanceOf(SignedOut);
  expect(view({ result: "session" })).toContain("Reload to sign in");
  await expect(loadPage(initial, signal)).rejects.toThrow();
  expect(view({ result: "error" })).toContain("Try again");
});

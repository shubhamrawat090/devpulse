import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { prepare, load, save } from "../src/app/capture/api";
import { CaptureButton } from "../src/app/capture/drawer";
import { Entries } from "../src/app/capture/workspace";

function form(values: Record<string, string>) {
  const fields = new FormData();
  for (const [key, value] of Object.entries(values)) fields.set(key, value);
  return fields;
}

const fields = { url: "https://example.org/", category: "LEARNING_MATERIAL" };
const row = { id: "1", originalUrl: fields.url, category: fields.category, savedAt: "2027-01-01T12:00:00Z",
  title: null, annotation: null, domain: "example.org", status: "SAVED" };
const note = { id: "2", text: "Debugged cache", occurredAt: null };
afterEach(() => vi.unstubAllGlobals());

it("requires a web URL, a category and nonblank notes", () => {
  for (const url of ["", "file:///tmp", "https://a:b@example.org"]) {
    expect(() => prepare("resources", form({ ...fields, url }))).toThrow();
  }
  expect(() => prepare("resources", form({ url: fields.url }))).toThrow();
  expect(() => prepare("work-notes", form({ text: " " }))).toThrow();
});

it("keeps selected text collapsed and includes all supplied context", () => {
  const html = renderToStaticMarkup(<CaptureButton kind="resources" saved={vi.fn()}/>);
  expect(html).toContain("<details><summary>Selected text");
  const values = { ...fields, title: "Reference", annotation: "Review", selectedText: "Excerpt" };
  expect(JSON.parse(prepare("resources", form(values)).body)).toEqual(values);
});

it("retries uncertain requests with identical JSON and key, rotating for changes or new saves", async () => {
  const first = prepare("resources", form(fields));
  const post = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce(Response.json(row, { status: 201 }));
  vi.stubGlobal("fetch", post);
  await expect(save(first)).rejects.toThrow();
  await expect(save(prepare("resources", form(fields), first))).resolves.toBeUndefined();
  for (const [path, options] of post.mock.calls) {
    expect(path).toBe("/api/resources");
    expect(options).toMatchObject({ method: "POST", body: JSON.stringify(fields),
      headers: { "Idempotency-Key": first.key, "Content-Type": "application/json" } });
  }
  expect(prepare("resources", form({ ...fields, title: "New" }), first).key).not.toBe(first.key);
  expect(prepare("resources", form(fields)).key).not.toBe(first.key);
});

it("omits blank dates and preserves an explicit local time through a service failure", async () => {
  const text = note.text;
  expect(JSON.parse(prepare("work-notes", form({ text })).body)).toEqual({ text });
  const when = "2026-12-18T14:30";
  const values = form({ text, occurredAt: when });
  const attempt = prepare("work-notes", values);
  const expected = { text, occurredAt: new Date(when).toISOString() };
  const post = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ ...note, ...expected }, { status: 201 }));
  vi.stubGlobal("fetch", post);
  expect(await save(attempt)).toContain("unavailable");
  expect(prepare("work-notes", values, attempt)).toEqual(attempt);
  expect(await save(attempt)).toBeUndefined();
  expect(post).toHaveBeenCalledWith("/api/work-notes", expect.objectContaining({ body: JSON.stringify(expected) }));
});

it("does not accept an unconfirmed creation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 201 })));
  await expect(save(prepare("resources", form(fields)))).rejects.toThrow();
});

it("loads separate progress, recent and self-reported lists, preserving server order", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ items: [{ ...row, status: "IN_PROGRESS" }] }))
    .mockResolvedValueOnce(Response.json({ items: [{ ...row, title: "Newest" }, { ...row, id: "b", title: "Older" }] }))
    .mockResolvedValueOnce(Response.json({ items: [note] }));
  vi.stubGlobal("fetch", fetch);
  const render = async (feed: "progress" | "recent" | "notes") => renderToStaticMarkup(
    <Entries feed={feed} rows={await load(feed, 0, new AbortController().signal)} retry={vi.fn()}/>);
  expect(await render("progress")).toContain("In Progress");
  expect(await render("recent")).toMatch(/Newest.*Older/s);
  expect(await render("notes")).toMatch(/Debugged cache.*Self-reported/s);
  expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/resources?limit=3&offset=0&status=IN_PROGRESS",
    "/api/resources?limit=3&offset=0", "/api/work-notes?limit=3&offset=0"]);
});

it("distinguishes unavailable lists from empty ones", () => {
  const render = (rows: [] | "loading" | "error" | "session") =>
    renderToStaticMarkup(<Entries feed="notes" rows={rows} retry={vi.fn()}/>);
  expect(render([])).toContain("Add a work note");
  expect(render("loading")).toContain("Loading");
  expect(render("error")).toContain("Try again");
  expect(render("session")).toContain("Session expired");
});

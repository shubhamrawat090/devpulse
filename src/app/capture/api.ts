import { categories, initial, list, request, resource, type Resource } from "../learning/resources";

export type Kind = "resources" | "work-notes";
export type Attempt = { key: string; body: string; kind: Kind };
export type Note = { id: string; text: string; occurredAt: string | null };

function note(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<Note>;
  return typeof row.id === "string" && !!row.id && typeof row.text === "string" &&
    (row.occurredAt === null || (typeof row.occurredAt === "string" && Number.isFinite(Date.parse(row.occurredAt))));
}

function localInstant(value: string) {
  const time = new Date(value);
  const local = new Date(+time - time.getTimezoneOffset() * 60000);
  if (local.toJSON()?.slice(0, 16) !== value) throw new Error("Enter a valid local date and time.");
  return time.toISOString();
}

export function prepare(kind: Kind, fields: FormData, previous?: Attempt): Attempt {
  const read = (key: string) => String(fields.get(key) ?? "").trim();
  let body: string;
  if (kind === "resources") {
    const url = read("url");
    const parsed = URL.canParse(url) ? new URL(url) : null;
    if (!parsed || !/^https?:\/\//i.test(url) || /[\s\\]/.test(url) || parsed.username || parsed.password)
      throw new Error("Enter an HTTP or HTTPS URL without credentials.");
    const category = read("category");
    if (!Object.hasOwn(categories, category)) throw new Error("Select a category.");
    body = JSON.stringify({ url, category, title: read("title") || undefined,
      annotation: read("annotation") || undefined, selectedText: read("selectedText") || undefined });
  } else {
    const text = read("text");
    if (!text) throw new Error("Write a note before saving.");
    const when = read("occurredAt");
    body = JSON.stringify({ text, occurredAt: when ? localInstant(when) : undefined });
  }
  if (previous?.kind === kind && previous.body === body) return previous;
  return { kind, body, key: crypto.randomUUID() };
}

export async function save({ kind, key, body }: Attempt) {
  const response = await fetch("/api/" + kind, {
    method: "POST", redirect: "error", body, signal: AbortSignal.timeout(30000),
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
  });
  if (response.status === 401) return "Session expired. Sign in again before retrying.";
  if (response.status === 400) return "Check the fields and try again.";
  if (response.status === 409) return "This request conflicts with an earlier save. Check your list before starting again.";
  if (response.status !== 201) return "Saving is unavailable. Your draft is here. Try again.";
  const data = await response.json();
  const input = JSON.parse(body);
  const confirmed = kind === "resources"
    ? resource(data) && data.originalUrl === input.url && data.category === input.category && data.status === "SAVED"
    : note(data) && data.text === input.text && (!input.occurredAt || data.occurredAt === input.occurredAt);
  if (!confirmed) throw new Error("Unconfirmed response");
}

export type Feed = "progress" | "recent" | "notes";
export async function load(feed: Feed, page: number, signal: AbortSignal): Promise<(Resource | Note)[]> {
  if (feed !== "notes") return list({ ...initial, status: feed === "progress" ? "IN_PROGRESS" : "" }, 3, signal);
  const limit = page ? 21 : 3;
  const offset = page ? (page - 1) * 20 : 0;
  const data = await request("/api/work-notes?limit=" + limit + "&offset=" + offset, { signal });
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items)
    || data.items.length > limit || !data.items.every(note)) throw new Error("Invalid notes");
  return data.items;
}

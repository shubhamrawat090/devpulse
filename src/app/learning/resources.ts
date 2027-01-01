export const statuses = { SAVED: "Saved", IN_PROGRESS: "In Progress", STUDIED: "Studied" };
export const categories = {
  LEARNING_MATERIAL: "Learning Material",
  TECHNICAL_REFERENCE: "Technical Reference",
  PROJECT_INSPIRATION: "Project Inspiration",
};

export type Status = keyof typeof statuses;
type Category = keyof typeof categories;
export type Query = { status: Status | ""; category: Category | ""; page: number };
export const initial: Query = { status: "", category: "", page: 1 };
export type Resource = {
  id: string;
  originalUrl: string;
  domain: string;
  title: string | null;
  annotation: string | null;
  status: Status;
  category: Category;
  savedAt: string;
};

export class SignedOut extends Error {}

export async function request(path: string, options: RequestInit): Promise<unknown> {
  const response = await fetch(path, { ...options, cache: "no-store", redirect: "error" });
  if (response.status === 401) throw new SignedOut();
  if (!response.ok) throw new Error("Resource request failed");
  return response.json();
}

export function resource(value: unknown): value is Resource {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<Resource>;
  if (typeof row.originalUrl !== "string") return false;
  const url = new URL(row.originalUrl);
  return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password &&
    url.hostname === row.domain && typeof row.id === "string" && !!row.id &&
    (row.title === null || typeof row.title === "string") &&
    (row.annotation === null || typeof row.annotation === "string") &&
    typeof row.status === "string" && Object.hasOwn(statuses, row.status) &&
    typeof row.category === "string" && Object.hasOwn(categories, row.category) &&
    typeof row.savedAt === "string" && Number.isFinite(Date.parse(row.savedAt));
}

export async function list(query: Query, limit: number, signal: AbortSignal): Promise<Resource[]> {
  const params = new URLSearchParams({ limit: String(limit), offset: String((query.page - 1) * size) });
  if (query.status) params.set("status", query.status);
  if (query.category) params.set("category", query.category);
  const data = await request("/api/resources?" + params, { signal });
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items)
    || data.items.length > limit || !data.items.every(resource)) throw new Error("Invalid resource list");
  return data.items;
}

// The server orders by savedAt DESC, id DESC. One lookahead row replaces a total count.
const size = 20;
export async function loadPage(query: Query, signal: AbortSignal) {
  const items = await list(query, size + 1, signal);
  const noMatches = !items.length && query.page === 1 && !!(query.category || query.status)
    && (await list(initial, 1, signal)).length > 0;
  return { items: items.slice(0, size), more: items.length > size, noMatches };
}

export type Page = Awaited<ReturnType<typeof loadPage>>;

export async function updateStatus(id: string, status: Status) {
  const data = await request("/api/resources/" + encodeURIComponent(id) + "/status", {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
  });
  if (!data || typeof data !== "object" || !("id" in data) || data.id !== id ||
    !("status" in data) || data.status !== status) throw new Error("Unconfirmed status");
  return status;
}

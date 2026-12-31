export class InvalidCapture extends Error {}
export class CaptureConflict extends Error {}

function check(ok: unknown): asserts ok {
  if (!ok) throw new InvalidCapture();
}

function fields(input: unknown, allowed: string[]): Record<string, unknown> {
  check(input && typeof input === "object" && !Array.isArray(input));
  check(Object.keys(input).every(k => allowed.includes(k)));
  return input as Record<string, unknown>;
}

function optional(value: unknown, max: number) {
  if (value == null) return null;
  check(typeof value === "string" && value.length <= max && !/[\0\uD800-\uDFFF]/u.test(value));
  return value.trim() || null;
}

function web(value: string) {
  check(/^https?:\/\/[^/?#]+/i.test(value) && !/[\s\\\x00-\x1f\x7f]/.test(value));
  const url = URL.parse(value);
  check(url && !url.username && !url.password && !value.split(/[/?#]/)[2].includes("@"));
  check(url.hostname.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
    || url.hostname.startsWith("["));
  return url;
}

function videoId(url: URL) {
  if (url.port || (url.pathname === "/watch" && url.searchParams.getAll("v").length !== 1)) return null;
  let id;
  if (url.hostname === "youtu.be") id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
    id = url.pathname === "/watch" ? url.searchParams.get("v")
      : /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

function category(value: unknown): "LEARNING_MATERIAL" | "TECHNICAL_REFERENCE" | "PROJECT_INSPIRATION" {
  check(value === "LEARNING_MATERIAL" || value === "TECHNICAL_REFERENCE" || value === "PROJECT_INSPIRATION");
  return value;
}

export function resourceInput(input: unknown) {
  const v = fields(input, ["url", "category", "title", "selectedText", "annotation", "channel", "thumbnail"]);
  const originalUrl = optional(v.url, 4096);
  check(originalUrl);
  const url = web(originalUrl);
  const youtubeVideoId = videoId(url);
  const channel = optional(v.channel, 256);
  const thumbnail = optional(v.thumbnail, 2048);
  check(youtubeVideoId || (!channel && !thumbnail));
  if (thumbnail) {
    const image = web(thumbnail);
    check(image.protocol === "https:" && !image.port &&
      ["i.ytimg.com", "img.youtube.com"].includes(image.hostname));
  }
  return {
    originalUrl, domain: url.hostname, category: category(v.category),
    type: youtubeVideoId ? "YOUTUBE" as const : "OTHER" as const,
    youtubeVideoId, channel, thumbnail, title: optional(v.title, 512),
    selectedText: optional(v.selectedText, 10000), annotation: optional(v.annotation, 4000),
  };
}

export function noteInput(input: unknown) {
  const v = fields(input, ["text", "occurredAt"]);
  const text = optional(v.text, 10000);
  check(text);
  if (v.occurredAt === undefined) return { text, occurredAt: undefined };
  const time = v.occurredAt;
  check(typeof time === "string" &&
    /^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(time));
  const occurredAt = new Date(time);
  const day = time.slice(0, 10);
  check(Number.isFinite(+occurredAt) && new Date(day).toJSON()?.startsWith(day));
  return { text, occurredAt };
}

function status(value: unknown): "SAVED" | "IN_PROGRESS" | "STUDIED" {
  check(value === "SAVED" || value === "IN_PROGRESS" || value === "STUDIED");
  return value;
}

export function statusInput(input: unknown) {
  return status(fields(input, ["status"]).status);
}

export function page(params: URLSearchParams, resources: boolean) {
  for (const key of params.keys()) {
    check(["limit", "offset", ...(resources ? ["status", "category"] : [])].includes(key));
    check(params.getAll(key).length === 1);
  }
  const limit = params.get("limit") ?? "20";
  const offset = params.get("offset") ?? "0";
  check(/^[1-9]\d?$/.test(limit) && Number(limit) <= 50 && /^\d{1,5}$/.test(offset));
  return {
    take: Number(limit), skip: Number(offset),
    status: params.has("status") ? status(params.get("status")) : undefined,
    category: params.has("category") ? category(params.get("category")) : undefined,
  };
}

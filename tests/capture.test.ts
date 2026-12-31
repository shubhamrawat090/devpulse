import { describe, expect, it } from "vitest";
import { resourceInput, noteInput, page, statusInput } from "../src/modules/learning/capture";

const category = "TECHNICAL_REFERENCE";
const url = "https://youtu.be/0123456789_";
const parse = (link: string) => resourceInput({ url: link, category });

describe("explicit capture", () => {
  it.each(["https://youtu.be:443/0123456789_", "http://youtube.com:80/watch?v=0123456789_"])
    ("accepts default ports %s", link => expect(parse(link).type).toBe("YOUTUBE"));
  it.each(["https://youtu.be:8443/0123456789_", "http://youtube.com:443/watch?v=0123456789_",
    "https://youtube.com/watch?v=0123456789_&v=abcdefghijk",
    "https://youtube.com/watch?v=0123456789_&v=0123456789_"])
    ("keeps ambiguous and custom-port links as ordinary resources %s", link => {
      expect(parse(link)).toMatchObject({ type: "OTHER", youtubeVideoId: null });
    });
  it.each(["http://example.org", "https://example.org/docs/article"])("accepts minimal %s", link => {
    expect(parse(link)).toMatchObject({ domain: "example.org", type: "OTHER", title: null,
      selectedText: null, channel: null, thumbnail: null });
  });
  it.each(["", "invalid", "http:example.org", "https:///x", "ftp://a.test", "javascript:alert(1)",
    "https://user@a.test", "https://user:pass@a.test", "https://bad host", "https://x..com",
    "https://x.test/" + "x".repeat(4096)])("rejects invalid URL %#", link => {
    expect(() => parse(link)).toThrow();
  });
  it.each(["youtu.be/", "youtube.com/watch?v=", "www.youtube.com/shorts/", "m.youtube.com/embed/",
    "youtube.com/live/"])("recognizes %s", prefix => {
    expect(parse("https://" + prefix + "0123456789_")).toMatchObject({
      type: "YOUTUBE", youtubeVideoId: "0123456789_",
    });
  });
  it.each(["youtube.com.example.org/watch?v=0123456789_", "notyoutu.be/0123456789_",
    "youtube.com/watch?v=short"])("does not infer a video from %s", suffix => {
    expect(parse("https://" + suffix).youtubeVideoId).toBeNull();
  });
  it("accepts optional video metadata", () => {
    expect(resourceInput({ url, category, channel: "Example", thumbnail: "https://i.ytimg.com/x" }).channel)
      .toBe("Example");
  });
  it.each([{ category: "BAD" }, { title: "x".repeat(513) }, { selectedText: "x".repeat(10001) },
    { status: "STUDIED" }, { ownerId: "foreign" }, { thumbnail: "javascript:x" },
    { thumbnail: "https://i.ytimg.com.invalid/x" }, { thumbnail: "https://user@i.ytimg.com/x" }])
    ("rejects invalid metadata %#", extra => {
      expect(() => resourceInput({ url, category, ...extra })).toThrow();
    });
  it.each([{ text: " " }, { text: "x".repeat(10001) }, { text: "a", provenance: "CAPTURED" },
    { text: "a", ownerId: "other" }, { text: "a", occurredAt: "2026-01-02T03:04:05" },
    { text: "a", occurredAt: "2026-02-30T03:04:05Z" }])("rejects invalid note %#", value => {
    expect(() => noteInput(value)).toThrow();
  });
  it("normalizes explicit offsets", () => {
    expect(noteInput({ text: " a ", occurredAt: "2026-12-31T05:30:00+05:30" }))
      .toEqual({ text: "a", occurredAt: new Date("2026-12-31T00:00:00Z") });
  });
  it("bounds queries and rejects extra fields", () => {
    for (const query of ["limit=51", "limit=1&limit=2", "offset=-1", "ownerId=x", "status=BAD"])
      expect(() => page(new URLSearchParams(query), true)).toThrow();
    expect(() => statusInput({ status: "SAVED", ownerId: "x" })).toThrow();
  });
});

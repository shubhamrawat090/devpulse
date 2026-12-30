import { describe, expect, it } from "vitest";
import { databaseUrl } from "../src/server/env";
import { rollingPeriod } from "../src/modules/activity/period";

describe("database settings", () => {
  const local = "postgresql://user@localhost/devpulse";
  const direct = "postgres://user@db.example.test/devpulse?sslmode=require";

  it("uses the direct URL only for migrations", () => {
    const env = { DATABASE_URL: local, DIRECT_URL: direct };
    expect(databaseUrl(env)).toBe(local);
    expect(databaseUrl(env, "migration")).toBe(direct);
    expect(databaseUrl({ DATABASE_URL: local }, "migration")).toBe(local);
  });

  it.each(["", "https://user@host/db", "postgres://user@localhost/",
    "postgres://user@remote.example.test/db?sslmode=disable"])("rejects unsafe or missing inputs", value => {
    expect(() => databaseUrl({ DATABASE_URL: value })).toThrow(/DATABASE_URL/);
  });

  it("does not echo malformed credentials", () => {
    expect(() => databaseUrl({ DATABASE_URL: "invalid-sensitive-value" }))
      .toThrow(/^DATABASE_URL must be a PostgreSQL URL with a user, host and database$/);
  });
});

describe("rolling activity periods", () => {
  it.each([1, 7] as const)("uses elapsed time across offset changes for %i days", days => {
    const now = new Date("2026-03-08T12:00:00-04:00");
    const { start, end } = rollingPeriod(now, days);
    expect(end.getTime() - start.getTime()).toBe(days * 24 * 3600 * 1000);
    expect(end).toEqual(now);
    expect(end).not.toBe(now);
  });
  it("rejects an invalid end", () => {
    expect(() => rollingPeriod(new Date(NaN), 1)).toThrow(RangeError);
  });
});

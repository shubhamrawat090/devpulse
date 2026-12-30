export function databaseUrl(
  env: Record<string, string | undefined>,
  purpose: "runtime" | "migration" = "runtime",
): string {
  const name = purpose === "migration" && env.DIRECT_URL?.trim()
    ? "DIRECT_URL" : "DATABASE_URL";
  const value = env[name]?.trim();
  if (!value) throw new Error(`${name} is required for database operations`);

  // URL parser errors can contain the complete credential. Never forward them.
  const url = URL.parse(value);
  if (!url || !["postgresql:", "postgres:"].includes(url.protocol)
    || !url.hostname || !url.username || url.pathname.length < 2 || url.hash) {
    throw new Error(`${name} must be a PostgreSQL URL with a user, host and database`);
  }
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    && !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") ?? "")) {
    throw new Error(`${name} requires TLS for remote connections`);
  }
  return value;
}

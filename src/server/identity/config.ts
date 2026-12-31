import "server-only";

type Env = Record<string, string | undefined>;

export function authConfig(env: Env) {
  const origin = env.BETTER_AUTH_URL;
  const clientId = env.GITHUB_APP_CLIENT_ID?.trim();
  const clientSecret = env.GITHUB_APP_CLIENT_SECRET?.trim();
  const keys = env.BETTER_AUTH_SECRETS;
  if (!origin || !clientId || !clientSecret || !keys) return null;

  const url = URL.parse(origin);
  if (url?.protocol !== "https:" || url.origin !== origin ||
      env.BETTER_AUTH_SECRET || env.AUTH_SECRET) return null;

  const secrets = keys.split(",").map(entry => {
    const [version, value] = entry.split(":");
    return { version: Number(version), value };
  });
  if (secrets.some(({ version, value }, i) =>
    !Number.isSafeInteger(version) || version < 1 ||
    !value || !/^[A-Za-z0-9_=-]{43,}$/.test(value) ||
    new Set(value).size < 12 || value === clientSecret ||
    keys.split(",")[i] !== version + ":" + value) ||
    new Set(secrets.map(s => s.version)).size !== secrets.length) return null;

  return { origin, clientId, clientSecret, secrets };
}

export type AuthConfig = NonNullable<ReturnType<typeof authConfig>>;

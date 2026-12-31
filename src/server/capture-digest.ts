import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { CaptureConflict } from "../modules/learning/capture";

function unavailable(): never {
  throw new Error("Capture verification unavailable");
}

// First key signs new reservations. Keep previous keys for existing retries.
export function captureDigest(input: string, env: Record<string, string | undefined> = process.env) {
  const keys = new Map<string, Buffer>();
  const reserved = [
    env.GITHUB_APP_CLIENT_SECRET, env.BETTER_AUTH_SECRET, env.AUTH_SECRET,
    ...(env.BETTER_AUTH_SECRETS ?? "").split(",").map(item => item.split(":")[1]),
  ];
  for (const entry of (env.CAPTURE_HMAC_KEYS ?? "").split(",")) {
    const match = /^(v[1-9][0-9]{0,8}):([a-f0-9]{64})$/.exec(entry);
    if (!match) unavailable();
    const [, version, hex] = match;
    const key = Buffer.from(hex, "hex");
    if (keys.has(version) || reserved.includes(hex) || new Set(key).size < 12 ||
        Array.from(keys.values()).some(other => key.equals(other))) unavailable();
    keys.set(version, key);
  }

  function sign(version: string) {
    const key = keys.get(version) ?? unavailable();
    return version + ":" + createHmac("sha256", key).update(input).digest("hex");
  }

  return {
    current: sign(keys.keys().next().value ?? unavailable()),
    verify(stored: string | null) {
      if (!stored) unavailable();
      const version = /^(v[1-9][0-9]{0,8}):[a-f0-9]{64}$/.exec(stored)?.[1];
      if (!version) unavailable();
      const expected = sign(version);
      if (!timingSafeEqual(Buffer.from(expected), Buffer.from(stored))) throw new CaptureConflict();
    },
  };
}

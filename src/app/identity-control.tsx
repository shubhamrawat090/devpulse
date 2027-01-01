"use client";

import { useState } from "react";

export async function requestIdentityChange(logout: boolean) {
  const response = await fetch(logout ? "/api/auth/sign-out" : "/api/auth/sign-in/social", {
    method: "POST", credentials: "same-origin", redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(logout ? {} : { provider: "github", callbackURL: window.location.origin + "/" }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error();
  if (logout) return null;

  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("redirect" in data) || data.redirect !== true ||
      !("url" in data) || typeof data.url !== "string") throw new Error();
  const target = new URL(data.url);
  if (target.origin !== "https://github.com" || target.pathname !== "/login/oauth/authorize"
    || target.username || target.password) throw new Error();
  return target.href;
}

export function IdentityControl({ logout = false }: { logout?: boolean }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit() {
    setPending(true);
    setFailed(false);
    try {
      const target = await requestIdentityChange(logout);
      if (target === null) {
        window.location.replace("/");
        return;
      }
      window.location.assign(target);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return <div>
    <button className={logout ? "logout" : "primary"} disabled={pending} onClick={submit}>
      <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {logout ? <path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5"/> :
          <path fill="currentColor" stroke="none" d="M12 .6A11.7 11.7 0 0 0 8.3 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.4 1 .1-.7.4-1.2.8-1.5-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.4 3.3 1.2a11 11 0 0 1 6 0C17.4 5 18.4 5.3 18.4 5.3c.7 1.7.3 3 .1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.5-2.8 5.5-5.4 5.8.4.4.8 1.1.8 2.2v3.1c0 .3.2.7.8.6A11.7 11.7 0 0 0 12 .6Z"/>}
      </svg>
      {pending ? "Please wait…" : logout ? "Sign out" : "Continue with GitHub"}
    </button>
    {failed && <p role="alert">{logout ? "Sign-out failed. Try again." : "Couldn’t start GitHub sign-in. Please try again."}</p>}
  </div>;
}

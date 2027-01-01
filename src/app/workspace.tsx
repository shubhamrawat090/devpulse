/* eslint-disable @next/next/no-html-link-for-pages -- document navigation rechecks sessions on every visit */
import { IdentityControl } from "./identity-control";
import { CaptureWorkspace } from "./capture/workspace";

const pages = [
  { href: "/", title: "Overview", description: "Your private workspace for learning and work notes." },
  { href: "/learning", title: "Learning", description: "Resources you save for study, reference or inspiration." },
  { href: "/work-notes", title: "Work Notes", description: "Personal notes about engineering decisions and discoveries." },
  { href: "/profile", title: "Developer Profile", description: "A private preview of how you share your progress.",
    heading: "Profile preview coming soon", detail: "Only stories you approve and explicitly publish will appear on your public profile." },
] as const;

const paths = [
  "M3 10 12 2l9 8v11h-6v-7H9v7H3Z",
  "M5 22V4q0-2 2-2h10q2 0 2 2v18l-7-5Z",
  "M4 22V2h10l6 6v14ZM14 2v6h6M8 12h8m-8 5h6M8 7h2",
  "M20 21a8 7 0 0 0-16 0M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0",
  "M3 12h18m-7-7 7 7-7 7",
  "M4 10h16v11H4ZM7 10V7a5 5 0 0 1 10 0v3",
  "M3 5h18M3 12h18M3 19h18",
];

function Icon({ index }: { index: number }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={paths[index]}/></svg>;
}

function Brand() {
  return <div className="brand">
    <svg aria-hidden="true" width="36" height="36" viewBox="0 0 34 34">
      <rect width="34" height="34" rx="9" fill="var(--blue)"/>
      <path d="M5 18h6l4-10 5 18 3-8h6" stroke="white" strokeWidth="2.5" fill="none" strokeLinejoin="round"/>
    </svg>DevPulse
  </div>;
}

export function Gate({ state }: { state: "login" | "loading" | "unavailable" | "error" }) {
  const messages = { login: "Sign in to DevPulse", loading: "Checking your session…",
    unavailable: "Sign-in unavailable", error: "Couldn’t verify your session" };
  return <main className="gate"><section className="paper" aria-live="polite">
    <Brand/><h1>{messages[state]}</h1>
    {state === "login" ? <IdentityControl/> : state !== "loading" && <>
      <p>{state === "unavailable" ? "GitHub sign-in isn’t configured for this workspace." :
        "Please try again to access your private workspace."}</p>
      <a className="primary" href="">Try again</a>
    </>}
  </section></main>;
}

export type Destination = 0 | 1 | 2 | 3;

export function Workspace({ active }: { active: Destination }) {
  const page = pages[active];
  const links = <div className="links">
    <nav aria-label="Workspace">{pages.map((item, i) =>
      <a key={item.href} href={item.href} aria-current={i === active ? "page" : undefined}>
        <Icon index={i}/>{item.title}
      </a>)}</nav>
    <IdentityControl logout/>
  </div>;
  return <div className="shell">
    <a className="skip" href="#content">Skip to content</a>
    <aside>
      <Brand/>{links}
      <details><summary aria-label="Workspace menu"><Icon index={6}/></summary>{links}</details>
    </aside>
    <main id="content">
      <h1>{page.title}</h1><p>{active === 1
        ? "A place to keep track of the resources you save, study and revisit."
        : page.description}</p>
      {"heading" in page ? <section className="paper empty">
        <Icon index={active}/><h2>{page.heading}</h2><p>{page.detail}</p>
        <a href="/">Go to Overview <Icon index={4}/></a>
      </section> : <CaptureWorkspace active={active}/>}
    </main>
  </div>;
}

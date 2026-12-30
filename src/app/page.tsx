"use client";

import { useState } from "react";

const examples = [
  { kind: "Build", mark: "</>", title: "Added keyboard navigation", detail: "Moved focus between search results with the arrow keys.", origin: "Example commit" },
  { kind: "Learn", mark: "✳", title: "Explored accessible comboboxes", detail: "Saved a guide to focus management for later study.", origin: "Saved resource" },
  { kind: "Build", mark: "✎", title: "Investigated an empty search state", detail: "Reproduced a stale result after clearing the query.", origin: "Personal note" },
];

export default function Workspace() {
  const [filter, setFilter] = useState("All");
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-10">
          <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34">
              <rect width="34" height="34" rx="10" fill="#304dde"/>
              <path d="M5 18h6l4-10 5 18 3-8h6" stroke="white" strokeWidth="2.5" fill="none" strokeLinejoin="round"/>
            </svg>
            DevPulse
          </div>
          <span className="text-sm text-slate-600">Workspace preview</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-9 sm:px-10 sm:py-14">
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#172755] p-7 text-white sm:p-12">
          <svg aria-hidden="true" className="absolute right-0 bottom-0 -z-10 h-full w-3/5 opacity-40 sm:opacity-100" viewBox="0 0 500 300" preserveAspectRatio="xMaxYMax slice">
            <circle cx="370" cy="112" r="60" fill="#ffbd85"/>
            {Array.from({length: 24}, (_, i) => (
              <path key={i} d={`M0 ${300+i*4} Q180 ${300-i*9} 290 ${180+i*6} T540 ${64+i*10}`} stroke={i%4 ? "#768aff" : "#b1d7ff"} fill="none" strokeWidth="1.6"/>
            ))}
          </svg>
          <p className="font-mono text-xs uppercase tracking-widest text-blue-200">Sample progress story</p>
          <h1 className="mt-5 max-w-sm text-4xl font-semibold tracking-tight sm:text-5xl">Making search keyboard-friendly</h1>
          <p className="mt-7 text-sm text-blue-100">Atlas UI &nbsp; / &nbsp; Personal project</p>
        </section>
        <section className="mt-10" aria-label="Sample activity">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-semibold tracking-tight">Story activity</h2>
            <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1">
              {["All", "Build", "Learn"].map(label => (
                <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
                  className="rounded-lg px-4 py-2 text-sm font-medium hover:text-blue-700 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm">{label}</button>
              ))}
            </div>
          </div>
          <ul aria-live="polite" className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5 sm:px-7">
            {examples.filter(item => filter === "All" || item.kind === filter).map(item => (
              <li key={item.title} className="flex items-start gap-4 py-6">
                <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl font-mono font-bold ${item.kind === "Build" ? "bg-indigo-50 text-indigo-700" : "bg-teal-50 text-teal-700"}`}>{item.mark}</span>
                <div className="flex-1">
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{item.detail}</p>
                  <p className="mt-2 text-xs font-medium text-slate-500">{item.origin}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-slate-600">Illustrative data only. No accounts or repositories are connected.</p>
        </section>
      </main>
    </>
  );
}

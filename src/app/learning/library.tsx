"use client";

import React, { useEffect, useState } from "react";
import { categories, initial, loadPage, SignedOut, statuses, updateStatus,
  type Page, type Query, type Status } from "./resources";
import "./library.css";

type Result = Page | "loading" | "error" | "session";
type Feedback = { id: string; state: "pending" | "failed" | "saved" };
type Props = {
  query: Query;
  result: Result;
  feedback?: Feedback;
  navigate: (query: Query) => void;
  change: (id: string, status: Status) => void;
};

const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const choices = Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>);

export function LibraryView({ query, result, feedback, navigate, change }: Props) {
  const busy = feedback?.state === "pending";
  const filtered = query.status || query.category;
  const clear = <button onClick={() => navigate(initial)} disabled={busy}>Clear filters</button>;
  if (result === "session") return <section className="paper empty">
    <h2 role="alert">Sign in again to see your library.</h2>
    <a href="">Reload to sign in</a>
  </section>;

  return <section className="paper library" aria-label="Learning library">
    <div className="filters">
      <label>Status
        <select value={query.status} disabled={busy}
          onChange={e => navigate({ ...query, status: e.target.value as Query["status"], page: 1 })}>
          <option value="">All statuses</option>{choices}
        </select>
      </label>
      <label>Category
        <select value={query.category} disabled={busy}
          onChange={e => navigate({ ...query, category: e.target.value as Query["category"], page: 1 })}>
          <option value="">All categories</option>
          {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {filtered && !(typeof result === "object" && result.noMatches) ? clear : null}
      <span>Newest first</span>
    </div>
    {feedback?.state === "saved" && query.status && <p className="notice" role="status">Status updated. Resource moved out of this filter.</p>}
    {result === "loading" ? <p className="empty" role="status">Loading resources…</p> :
      result === "error" ? <div className="empty">
        <h2 role="alert">Couldn’t load your resources.</h2>
        <button onClick={() => navigate(query)}>Try again</button>
      </div> : !result.items.length ? <div className="empty" role="status">
        {result.noMatches ? <><h2>No resources match these filters.</h2>{clear}</> :
          <><h2>Your learning library is empty.</h2><p>Resources you save will appear here.</p></>}
      </div> : <>
        <ul>{result.items.map(item => {
          const title = item.title?.trim() || item.domain;
          const state = feedback?.id === item.id ? feedback.state : undefined;
          return <li key={item.id}>
            <div>
              <h2><a href={item.originalUrl} target="_blank" rel="noopener noreferrer">
                <span>{title}</span>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 19 19 5M6 5h13v13"/>
                </svg><span className="sr-only"> (opens in a new tab)</span>
              </a></h2>
              <p>{item.title?.trim() && item.domain + " · "}{categories[item.category]} · <time dateTime={item.savedAt}>Saved {date.format(new Date(item.savedAt))}</time></p>
              {item.annotation && <p className="annotation">{item.annotation}</p>}
            </div>
            <div>
              <select aria-label={"Status for " + title} value={item.status} disabled={busy}
                onChange={e => change(item.id, e.target.value as Status)}>{choices}</select>
              {state === "failed" ? <p role="alert">Update unconfirmed. Try again.</p> :
                <p role="status">{state === "pending" ? "Updating…" : state === "saved" ? "Status updated." : ""}</p>}
            </div>
          </li>;
        })}</ul>
        <nav aria-label="Library pages">
          <button disabled={busy || query.page === 1} onClick={() => navigate({ ...query, page: query.page - 1 })}>Previous</button>
          <strong aria-live="polite">Page {query.page}{!result.more && " of " + query.page}</strong>
          <button disabled={busy || !result.more || query.page >= 5000} onClick={() => navigate({ ...query, page: query.page + 1 })}>Next</button>
        </nav>
      </>}
  </section>;
}

export function LearningLibrary() {
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<Result>("loading");
  const [feedback, setFeedback] = useState<Feedback>();

  useEffect(() => {
    const controller = new AbortController();
    loadPage(query, controller.signal).then(page => {
      if (controller.signal.aborted) return;
      // A status edit can remove the final result on the last filtered page.
      if (!page.items.length && query.page > 1) setQuery({ ...query, page: query.page - 1 });
      else setResult(page);
    }).catch(error => {
      if (!controller.signal.aborted) setResult(error instanceof SignedOut ? "session" : "error");
    });
    return () => controller.abort();
  }, [query]);

  function navigate(next: Query) {
    setFeedback(undefined);
    setResult("loading");
    setQuery({ ...next });
    if (next.page !== query.page) window.scrollTo(0, 0);
  }

  async function change(id: string, status: Status) {
    if (feedback?.state === "pending" || typeof result !== "object") return;
    setFeedback({ id, state: "pending" });
    try {
      const confirmed = await updateStatus(id, status);
      setFeedback({ id, state: "saved" });
      if (query.status) {
        setResult("loading");
        setQuery({ ...query });
      } else {
        setResult({ ...result, items: result.items.map(item =>
          item.id === id ? { ...item, status: confirmed } : item) });
      }
    } catch (error) {
      if (error instanceof SignedOut) setResult("session");
      setFeedback({ id, state: "failed" });
    }
  }

  return <LibraryView {...{ query, result, feedback, navigate, change }}/>;
}

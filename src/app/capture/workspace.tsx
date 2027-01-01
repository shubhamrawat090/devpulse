"use client";

import React, { useEffect, useState } from "react";
import { LearningLibrary } from "../learning/library";
import { categories, SignedOut, statuses, type Resource } from "../learning/resources";
import { load, type Feed, type Note } from "./api";
import { CaptureButton } from "./drawer";
import "./workspace.css";

const empty = {
  progress: "Mark a resource In Progress in Learning to pick it up here.",
  recent: "Your saved resources will appear here.",
  notes: "Add a work note to keep track of what you worked on.",
};

type Rows = (Note | Resource)[] | "loading" | "session" | "error";

export function Entries({ rows, feed, retry }: { rows: Rows; feed: Feed; retry: () => void }) {
  if (rows === "loading") return <p role="status">Loading…</p>;
  if (rows === "session") return <a href="">Session expired. Reload to sign in.</a>;
  if (rows === "error") return <div role="alert">Couldn’t load this list.<button onClick={retry}>Try again</button></div>;
  if (!rows.length) return <p>{empty[feed]}</p>;
  return <ul>{rows.slice(0, 20).map(row => <li key={row.id}>
    {"text" in row ? <>
      <div className="note-body">{row.text}</div>
      <p>Self-reported{row.occurredAt && <> · <time dateTime={row.occurredAt}>
        {new Date(row.occurredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
      </time></>}</p>
    </> : <>
      <a href={row.originalUrl} target="_blank" rel="noopener noreferrer">
        {row.title?.trim() || row.domain} <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
      </a>
      <p>{row.title?.trim() && row.domain + " · "}{categories[row.category]} · Saved {new Date(row.savedAt).toLocaleDateString(undefined, { dateStyle: "medium" })} · {statuses[row.status]}</p>
    </>}
  </li>)}</ul>;
}

function Results({ feed, page, move }: { feed: Feed; page: number; move: (page: number) => void }) {
  const [rows, setRows] = useState<Rows>("loading");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(feed, page, controller.signal).then(items => {
      if (!controller.signal.aborted) setRows(items);
    }).catch(error => {
      if (!controller.signal.aborted) setRows(error instanceof SignedOut ? "session" : "error");
    });
    return () => controller.abort();
  }, [feed, page, retry]);
  return <>
    <Entries rows={rows} feed={feed} retry={() => { setRows("loading"); setRetry(retry + 1); }}/>
    {page > 0 && Array.isArray(rows) && (page > 1 || rows.length > 20) &&
      <nav aria-label="Work note pages">
        <button disabled={page === 1} onClick={() => move(page - 1)}>Previous</button>
        Page {page}
        <button disabled={rows.length <= 20 || page >= 5000} onClick={() => move(page + 1)}>Next</button>
      </nav>}
  </>;
}

function Section({ feed, title }: { feed: Feed; title: string }) {
  return <section>
    <header><h2>{title}</h2>{feed === "notes" ? <a href="/work-notes">View notes →</a> : <a href="/learning">View Learning →</a>}</header>
    <Results feed={feed} page={0} move={() => {}}/>
  </section>;
}

function Notes() {
  const [page, setPage] = useState(1);
  return <section className="paper activity">
    <Results key={page} feed="notes" page={page} move={next => { setPage(next); window.scrollTo(0, 0); }}/>
  </section>;
}

export function CaptureWorkspace({ active }: { active: number }) {
  const [resources, refreshResources] = useState(0);
  const [notes, refreshNotes] = useState(0);
  const [message, announce] = useState("");
  return <>
    <div className="quick">
      {active !== 2 && <CaptureButton kind="resources" saved={() => {
        refreshResources(resources + 1);
        announce("Resource saved.");
      }}/>}
      {active !== 1 && <CaptureButton kind="work-notes" secondary={active === 0} saved={() => {
        refreshNotes(notes + 1);
        announce("Work note added.");
      }}/>}
    </div>
    <div className="receipt" role="status" key={resources + notes}>{message}</div>
    {active === 1 ? <LearningLibrary key={resources}/> : active === 2 ? <Notes key={notes}/> :
      <div className="paper activity overview">
        <Section key={"progress" + resources} feed="progress" title="Continue Learning"/>
        <Section key={"recent" + resources} feed="recent" title="Recently Saved"/>
        <Section key={"notes" + notes} feed="notes" title="Recent Work Notes"/>
        <section>
          <header><h2>Developer Profile</h2><a href="/profile">View profile →</a></header>
          <p>No private profile preview is available yet.</p>
        </section>
      </div>}
  </>;
}

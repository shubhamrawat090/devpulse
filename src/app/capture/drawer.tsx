import React, { useRef, useState } from "react";
import { categories } from "../learning/resources";
import { prepare, save, type Attempt, type Kind } from "./api";

export function CaptureButton({ kind, secondary, saved }: {
  kind: Kind; secondary?: boolean; saved: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const attempt = useRef<Attempt | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const resource = kind === "resources";
  const title = resource ? "Save a Resource" : "Add a Work Note";

  function close(discard: boolean) {
    const dialog = modal.current!;
    const form = dialog.querySelector("form")!;
    if (discard && (form.querySelector("input:invalid[type=datetime-local]") ||
      Array.from(new FormData(form).values()).some(Boolean)) && !window.confirm("Discard your changes?")) return;
    dialog.close();
    form.reset();
    dialog.querySelector("details")?.removeAttribute("open");
    attempt.current = undefined;
    setError("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    try {
      attempt.current = prepare(kind, new FormData(event.currentTarget), attempt.current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Check your entries.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const problem = await save(attempt.current);
      if (problem) setError(problem);
      else {
        close(false);
        saved();
      }
    } catch {
      setError("Save not confirmed. Retry with the same entries to avoid duplicates.");
    } finally {
      setPending(false);
    }
  }

  return <>
    <button className={secondary ? "outline-action" : "primary"} aria-haspopup="dialog"
      onClick={event => {
        event.currentTarget.focus();
        modal.current!.showModal();
        modal.current!.querySelector<HTMLElement>("[name]")!.focus();
      }}>{title}</button>
    <dialog ref={modal} className="capture" aria-labelledby={kind + "-title"} aria-describedby={kind + "-hint"}
      onCancel={e => { e.preventDefault(); if (!pending) close(true); }}>
      <form onSubmit={submit}>
        <header><h2 id={kind + "-title"}>{title}</h2>
          <button type="button" aria-label="Close" disabled={pending} onClick={() => close(true)}>×</button>
        </header>
        <fieldset disabled={pending}>
          <p id={kind + "-hint"}>{resource ? "Private to you. New resources start as Saved." : "Private to you and labeled as self-reported."}</p>
          {resource ? <>
            <label>Resource URL<input type="url" required name="url" maxLength={4096} placeholder="https://…"/></label>
            <label>Title <span>(optional)</span><input name="title" maxLength={512}/></label>
            <label>Category<select name="category" required defaultValue="">
              <option value="" disabled>Select a category</option>
              {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>Personal annotation <span>(optional)</span><textarea name="annotation" rows={3} maxLength={4000}/></label>
            <details><summary>Selected text (optional)</summary>
              <textarea aria-label="Selected text" name="selectedText" rows={4} maxLength={10000}/>
            </details>
          </> : <>
            <label>Note<textarea name="text" required rows={7} maxLength={10000} placeholder="What did you work on or learn?"/></label>
            <label>Occurrence date and time <span>(optional)</span>
              <input type="datetime-local" name="occurredAt" aria-describedby="local-hint"/></label>
            <p id="local-hint">Local time. Leave blank to use the time you save this note.</p>
          </>}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={pending} onClick={() => close(true)}>Cancel</button>
          <button className="primary" disabled={pending} aria-live="polite">
            {pending ? "Saving…" : resource ? "Save resource" : "Add work note"}
          </button>
        </footer>
      </form>
    </dialog>
  </>;
}

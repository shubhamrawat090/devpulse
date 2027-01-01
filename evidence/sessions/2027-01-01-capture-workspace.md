# 3B.2C · Capture and Overview · January 1, 2027

CODEX-3B2C · feature/milestone-3b2a-workspace-shell · 444b2638b9e07e59a24a781d0401074fb7a22c22 plus uncommitted 3B.2A and B. Owner and mentor review, commit and CI pending. Model, effort and tokens — Not available in source records.

Owner brief and local implementation · [R3–R5](../../docs/PRD.md) → [D02 and D10](../../docs/decision-log.md) → [capture API](../../docs/private-capture.md) → [workspace](../../src/app/capture/workspace.tsx) → [tests](../../tests/workspace-capture.test.tsx). Codex inspected contracts, used frontend-app-builder and image generation for layout, wrote React components and exercised them with terminal and browser tools.

The native modal shares focus handling, discard confirmation and in-memory retries. POST uses JSON and Idempotency-Key. Unchanged retries retain the key and exact body while the form stays open. Closing or reloading loses that retry state. A confirmed 201 refreshes relevant lists and resets the corresponding full list to its first page and default filters. Overview requests three records per list. Work Notes uses 20 plus one lookahead, through page 5000. Saved time and occurrence time respectively determine descending server order, with descending ID ties. Notes are self-reported. No profile data is assumed.

## Local checks

Isolated copy without environment files. Initial ESLint flagged an unused suppression. Removed it and ran npm test (87 passed in seven files including seven new tests), npm run typecheck, npm run lint and npm run build -- --webpack successfully. Tests cover required fields, optional context, dates, replay, payload changes, acknowledgements, feeds and state rendering.

Temporary in-memory endpoints and a fixture workspace replaced authentication only in the separate preview. Browser checks covered URL and note focus, clean Escape and focus return, selected text expansion, both forms retaining values on simulated 503, edited submissions closing on success and both Overview lists refreshing. Dismissing the Cancel confirmation retained the draft. A modified Escape automation timed out at the native prompt. No live OAuth, database persistence, isolation or signing checks. Verify those with disposable accounts before relying on live capture.

## Visual review

Headless Chrome fixtures · [Overview 1300 × 1100](../screenshots/3b2c-desktop.png) · [resource 1280 × 900](../screenshots/3b2c-resource.png) · [note 390 × 844](../screenshots/3b2c-mobile.png). Compared with the generated concept, the original pulse navigation and Arial scale remain. Actions sit below the existing description. Dividers, muted metadata, compact external arrows and white right drawer follow the concept. Mobile uses full width. Explicit privacy hints and an unavailable profile state replace illustrative content.

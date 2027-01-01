# 3B.2B · Learning dashboard · January 1, 2027

CODEX-3B2B · feature/milestone-3b2a-workspace-shell · base 444b2638b9e07e59a24a781d0401074fb7a22c22 plus the uncommitted 3B.2A shell. Commit, CI and owner and mentor review pending. Model, reasoning effort and token totals — Not available in source records.

Owner brief and local work on January 1, 2027 · [R5](../../docs/PRD.md) → [D10](../../docs/decision-log.md) → [capture contract](../../docs/private-capture.md) → [library](../../src/app/learning/library.tsx) → [tests](../../tests/learning.test.tsx). Codex inspected source, used the frontend skill and image generation for a layout reference, implemented the client, ran terminal checks and exercised the browser. No new product decisions.

The existing private gate and owner-scoped handlers remain authoritative. GET returns items in descending savedAt and ID order. Combined filters reset the offset. Fetching 21 rows displays 20 and detects another page. The last page reveals the total. The five-digit API offset limits navigation to page 5000. A one-row unfiltered read distinguishes an empty library from an empty filter result. PATCH sends only status and must acknowledge the same ID and status. Studied remains self-reported.

## Local checks

An isolated source copy used existing dependencies without environment files. Initial typecheck and build caught an unknown status return type. Returning the typed choice after comparing the acknowledgement resolved it. Fresh npm test passed 80 tests in six files, including six new cases. npm run typecheck, npm run lint and npm run build -- --webpack passed. The ordering test checks the database query through a mock and verifies rendered order. No live OAuth, database, account isolation or persistence test ran.

A separate temporary browser preview substituted synthetic GET and PATCH responses and mounted the workspace without sign-in. In-app browser checks covered a successful edit, a 503 retaining Saved, Next to page two, filter reset to page one, combined filters with no matches and clearing both. Fixtures do not persist edits. No preview routes or data ship.

## Visual comparison

[Desktop](../screenshots/3b2b-desktop.png) (1300 × 950) and [mobile](../screenshots/3b2b-mobile.png) (390 × 844) are headless Chrome captures of that preview. Compared with the generated library concept, the implementation keeps the heading and description, one white sheet, divided rows, external arrows, secondary annotations and right-aligned status controls. It follows [DESIGN.md](../../DESIGN.md) for the pulse mark, four navigation destinations, Arial scale, spacing and mobile menu. The fixed sort is a label instead of an interactive selector. Real page size puts pagination below the fold. Mobile stacks filters and row controls and omits the sort label.

Next review should verify authenticated reads, edits across reloads and separation between two disposable accounts before proceeding to capture UI.

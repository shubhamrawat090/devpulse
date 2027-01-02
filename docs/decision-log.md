# Decision log

## Confirmed product decisions

Entries D01–D06 are inherited from the owner-supplied kickoff brief, sections 2–8. Original dates and times are unknown. At the 2026-12-28 kickoff, all entries were unimplemented, with no associated implementation commits or PRs. The [kickoff session](../evidence/sessions/2026-12-28-kickoff.md) records transcription only.

| ID | Context and alternatives | Decision and reasoning | Consequences | PRD |
|---|---|---|---|---|
| D01 | Activity statistics alone leave authors to reconstruct meaning. Separate output editors duplicate work. | Center the product on one Progress Story so reviewed content can travel across surfaces. | Edits and publication state must stay consistent. | R2, R6–R9 |
| D02 | Whole-history analysis confuses curiosity with study and collects unrelated data. | Require intentional extension capture and separate learning status to preserve intent and minimize processing. | Unsaved activity is missed and status requires user input. | R4–R6 |
| D03 | Resume Studio could reuse evidence but requires a separate career workflow. | Defer it and other career features to protect the one-month story journey. | No tailored resumes or job matching in the MVP. | PRD boundaries, R1–R9 |
| D04 | Free-form generation and per-event processing risk invention and unnecessary cost. | Use structured, evidence-linked generation on demand or in batches with one initial provider and author review. | Validation and editing add work. A valid ID alone cannot establish truth. | R6–R7 |
| D05 | Automatic publication or unrestricted source links could expose private work. | Progress Stories are private by default. Approving a story does not make it public. Publishing it requires a separate, explicit action by the author. | Public content needs a separate disclosure review. | R9–R10 |
| D06 | Multiple coding integrations would spread ingestion effort across platforms. | Start with GitHub, supplement with manual notes and intentional learning capture. | Work elsewhere needs user context. | R1–R5 |

## Approved PRD decisions · 2026-12-28

The project owner and technical mentor approved the [PRD](PRD.md) on 2026-12-28, as confirmed in the owner's milestone brief. Approval time unknown. D07–D18 refine the kickoff decisions. All twelve remain unimplemented. No implementation commits or PRs exist.

| ID | Context and alternatives | Decision and reasoning | Consequences | PRD |
|---|---|---|---|---|
| D07 | Calendar days and elapsed windows answer different questions. | Offer all six PRD ranges, suggest the browser timezone and allow changes. Store UTC timestamps. | Use the selected timezone consistently for boundaries, groups and summaries. | R2, R6, R8 |
| D08 | Signing in should not grant repository access. | Use GitHub-only sign-in and the same DevPulse account in Chrome. Authorize repositories separately. | Defer Google sign-in. Identity sharing needs review. | R1, R4, R10 |
| D09 | Broad access could disclose private work. | Use a minimum-permission read-only GitHub App for commits, pull requests and metadata from explicitly selected public or authorized private repositories. | Allow selection changes. Defer Issues and prevent automatic disclosure of private details. | R1, R2, R9–R10 |
| D10 | Optional metadata can be absent. | Follow the PRD capture fields and categories. Default to Saved and treat Studied as self-reported. | No mandatory transcript or page scraping. Missing optional data cannot block saving. | R4–R5 |
| D11 | Per-event processing wastes quota and limits author control. | Start with Gemini behind a small replaceable interface. Authors initiate single or batch requests and may revise visible instructions and regenerate. | Limit usage, preserve inputs on failure and enforce safeguards regardless of prompts. | R6–R7, R10 |
| D12 | An evidence ID cannot validate an interpretation or a later factual edit. | Distinguish platform records, AI claims, user reports and material edits. Validate selected IDs and semantic support. | Preserve links for stylistic edits and label changed facts user-edited. Authors own their manual claims. | R3, R5–R9 |
| D13 | Disconnecting access need not erase history. | Stop sync immediately, revoke or remove authorization and disable webhooks. Keep imports and private stories. | Deletion is separate for GitHub and future integrations. | R1, R10 |
| D14 | Withdrawal and permanent removal have different consequences. | Apply the PRD rules for unpublishing, resource deletion, import deletion and account deletion. Explain and confirm destructive actions. | Disable public access immediately on unpublish. Respect retention choices, clean up evidence and define backup and log retention. | R5–R10 |
| D15 | Recurring bills and dependence on an always-on owner computer are unacceptable. | Use Vercel for live web deployment and require zero recurring owner cost, free supporting services and no mandatory paid dependencies or API usage. | Verify quotas, performance and billing risk before choosing services. | R1–R10 |
| D16 | Shared capacity is finite. | Offer capped server-side Gemini access with exhaustion notices and optional browser-local BYOK, one active key per device. | No silent charges, server storage of user keys or key sync. Disclose storage risks and support removal and replacement. Assess direct requests. | R6, R10 |
| D17 | Multiple templates would dilute work on readability. | Use one responsive six-section template with editing, hiding, reordering and preview. | Preserve provenance and approved content across surfaces. Defer elaborate styling and a marketplace. | R7–R9 |
| D18 | Savings and comprehension need measurement. | Adopt the PRD pilot plan for approximately 3–5 developers and five readers. | Measure time, comprehension, omissions, corrections, unsupported claims and privacy. Targets remain untested. | R1–R10 |

**D16 partially superseded by D21 on 2026-12-29.** The D16 row above records the original approval. Its shared Gemini allowance and associated controls are deferred beyond the initial MVP. The browser-local BYOK rules remain in force.

**Owner-approved scope clarification · 2026-12-29 (R6, R10).** The following scope supersedes D16’s device-wide wording. **One active Gemini API key per signed-in DevPulse account per browser profile.** Isolate accounts within each profile and keep profiles separate. D21 retains optional, BYOK-only generation. The [PRD](PRD.md) requires memory-only use by default and explicit opt-in for protected local persistence. The [research review](research/byok-security-research.md) leaves credential routing unresolved.

## Approved PRD refinements · 2026-12-29

The project owner and technical mentor approved D19–D23 on 2026-12-29, as recorded in the owner's review brief. Exact time unknown. These [PRD](PRD.md) refinements remain unimplemented.

| ID | Context and alternatives | Decision and reasoning | Consequences | PRD |
|---|---|---|---|---|
| D19 | Editing in place could expose unfinished work. | Publish an identifiable version and keep later edits in a private revision. Require review, approval and explicit republication. | Keep the previous version visible until replaced or unpublished. Preserve the link unless publication settings change. Unpublishing immediately removes access and retains the private story. | R7–R10 |
| D20 | Sign-in must not grant repository access. | One GitHub App supports separate identity and installation flows. Use installation tokens only for explicitly selected repositories. | Keep GitHub credentials server-side. Discuss trade-offs with the owner before introducing a separate OAuth App. | R1, R4, R10 |
| D21 | A shared allowance introduces funding, quota and privacy obligations. | Initial MVP generation is optional and BYOK-only. Retain D16 browser-local controls. Disclose Gemini data handling and allow record inspection and selection before each request. | Preserve mandatory safeguards and the full manual journey. Defer shared access pending funding and review of provider terms, privacy and quotas. | R1–R10 |
| D22 | Continuous ingestion adds background work and cost. | Automatically import after installation and selection, then use **Sync now** for changes since the last successful sync. | Show progress, status and last success. Support recovery and duplicate-free retries. Defer scheduled sync, continuous webhooks and real-time updates. | R1–R2 |
| D23 | Live updates could alter a reviewed story. | Keep stories as curated snapshots. New activity enters the timeline only until explicitly selected for a revision. | Apply D19 review, approval and republication rules before replacing public content. | R2, R7–R9 |

## Owner-approved architecture directions · AD01–AD08

The project owner and technical mentor approved the [architecture](architecture/architecture.md) including AD01–AD08 on 2026-12-30. See the [review evidence and remaining gates](../evidence/reviews/2026-12-30-architecture.md). These architecture identifiers are separate from D01–D23. Implementation was authorized at approval. See the [identity checkpoint](../evidence/sessions/2026-12-31-milestone-3a.md) for subsequent work. D24 remains proposed and unapproved.

| ID | Owner-approved direction | Consequence | PRD |
|---|---|---|---|
| AD01 | Support public and private personal and organization repositories. Require individual access, authorized installation including required organization approval, and explicit DevPulse selection. | Show ownership type, visibility, access level and authorization status. Revalidate before sync and stop on uncertainty. Never automatically disclose private activity. | R1, R2, R10 |
| AD02 | Initial imports run automatically on durable server-side execution after browser closure. PostgreSQL records jobs and checkpoints. | Bound work and retry idempotently. Later sync requires **Sync now**. No schedules, continuous webhooks or owner computer. Execution provider pending. | R1–R2 |
| AD03 | Prioritize GitHub-resolved authors, reliable co-authors and PR creators. | Committer, merger, ownership and membership alone prove no personal contribution. Keep other activity contextual or unattributed. | R2, R7 |
| AD04 | Import 90 days by default and show actual coverage. | Older history requires explicit backfill. | R1–R2 |
| AD05 | Combine verified personal default-branch commits with the user's open, closed and merged PRs and their commits. | Deduplicate across paths. Avoid crawling every branch and disclose possible omissions for work outside PRs. | R1–R2 |
| AD06 | Explain and confirm removal everywhere or explicit retention of approved representations in existing stories. | Withdraw affected publications on removal and require corrected review and republication. Exclude deleted sources from the dashboard and future generation. Explain backup limits. | R5–R10 |
| AD07 | Prefer a Next.js and TypeScript modular monolith with PostgreSQL at ₹0 recurring owner cost. Evaluate Neon then Supabase, conditional Vercel then Netlify then Cloudflare. | Avoid extra infrastructure. Use native recovery where available and separate encrypted logical exports outside GitHub. Manually rehearse restoration before submission. Defer monthly automation. | R1–R10 |
| AD08 | Encrypt GitHub user refresh tokens before server-side database storage for browser-independent imports. Keep the encryption key in protected server configuration outside the database. | Refresh only as needed and rotate atomically across jobs. Exclude credentials from job records, workflow payloads and logs. Revalidate individual repository access before sync. Pause and require reconnection if authorization is invalid or unverifiable. Revoke applicable credentials and delete stored refresh tokens on disconnect. Gemini BYOK storage remains browser-local. | R1, R10 |

## Technical options within the approved architecture

The approved directions above govern these options. Specific tools, vendors and operational details still require evaluation.

| Topic | Recommendation for review | Alternative and trade-off |
|---|---|---|
| Application | Modular monolith with Next.js and TypeScript, separating capture, stories and publishing. | Separate services allow independent scaling but add deployment and coordination work. |
| Persistence | PostgreSQL with Prisma for relationships, migrations and transactional updates. | Direct SQL offers query control with more manual mapping. Review constraints for deduplication and ownership. |
| GitHub | Evaluate resumable background work for automatic initial imports and manual incremental sync. | Inline requests reduce infrastructure but make interruptions harder to recover from. Durable execution provider remains open. |
| Extension | Evaluate Manifest V3 with current-page access on explicit action. | A manual URL form is simpler but loses in-page context and does not meet R4 alone. |
| Generation | Evaluate how to enforce quotas and validate both on-demand and batch Gemini requests. | Assess latency, privacy and structured output quality for both modes. |
| Verification | Evaluate Vitest, Playwright and GitHub Actions for unit, browser and CI checks. | Manual checks help judge visual quality but provide limited regression coverage. Verify extension testing feasibility. |

### 3C.0B.6 · Owner security decision · January 2, 2027

The [owner deferred hosted Cloudflare execution](../evidence/reviews/2027-01-02-cloudflare-hosted-deferral.md). Keep the experiment local and synthetic only. Do not issue account-wide Workers Scripts Write, authenticate with Cloudflare, provision, deploy or trigger hosted resources. Private Workflow bindings remain an unapproved design option. No production provider was selected. AD02 and AD07 still require durable background execution and ₹0 recurring owner cost.

## New entry template

- ID, title, date/time with zone if known, author and source
- Status (proposed, accepted, rejected or superseded), reviewers and approval references
- Context, problem and related requirements
- Alternatives considered and why each was accepted or rejected
- Decision, rationale, trade-offs and consequences
- Implementation status, commits, PRs, tests and evidence links
- Supersedes or superseded by, if applicable

Keep earlier records intact. Link significant product changes from [product evolution](product-vision.md).

## Product Experience Decisions — 2026-12-31

The owner approved each selection in the [December 31 discovery session](../evidence/sessions/2026-12-31-product-prototype-brainstorm.md). These guide the [experience](product-experience.md). Implementation remains pending. References use [PRD](PRD.md) sections and [architecture](architecture/architecture.md) section numbers.

| ID | Approved | Context and alternative | Owner selection and reason | Implication | PRD · architecture |
|---|---|---|---|---|---|
| PX-01 | 2026-12-31 | Activity counts miss learning | A new way for developers to communicate progress, so work has context | Connect claims to evidence | Outcome and audience · §§3, 9 |
| PX-02 | 2026-12-31 | A profile-only home hides capture work | Private hybrid Workspace with prominent preview keeps visibility legible | Always expose preview and pending changes | Primary journey, R9 · §§3, 10 |
| PX-03 | 2026-12-31 | A chronology alone buries accomplishments | Hybrid story-led Developer Profile gives readers a starting point | Feature stories before timeline and deeper journeys | R8 · §§9–10 |
| PX-04 | 2026-12-31 | Separate editors could diverge | Journey and Project Stories share one engine to preserve provenance | Vary focus, reuse editing and versioning | R6–R8 · §§3, 9–10 |
| PX-05 | 2026-12-31 | Repeated event lists add little insight | Timeline gives chronology and stories explain meaning | Link events to narrative without repeating it | R2, R8 · §9 |
| PX-06 | 2026-12-31 | Repeated social composition costs time | LinkedIn distributes externally while DevPulse organizes the evidence | Sharing need not depend on social integration | Outcome and audience, R9 · §10 |
| PX-07 | 2026-12-31 | Live mirroring can disclose edits | Only explicitly selected, approved and published immutable versions are public to preserve consent | Keep drafts private and require explicit republication under D05, D19, D23 | R7–R10 · §§10, 13 |

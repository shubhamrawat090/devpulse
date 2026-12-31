# Product requirements

**APPROVED — Project owner and technical mentor review completed, 2026-12-28.**

The project owner and technical mentor approved refinements D19–D23 on 2026-12-29. The [vision](product-vision.md) and the [approved decisions](decision-log.md) guide the requirements below. Both reviewers approved the [architecture](architecture/architecture.md) on 2026-12-30.

## Outcome and audience

A developer who builds and learns across tools wants to share progress without reconstructing the day. A public reader wants a quick, trustworthy account. Success means less author effort, accurate claims and a readable result under the author's control.

**Proposed pilot** — Ask approximately 3–5 developers to prepare comparable updates manually and with DevPulse. Record elapsed time in both conditions, missing context, unsupported claims, edits and rejected claims. Ask five readers to identify what was built and learned without coaching.

| Measurement | Target or observation |
|---|---|
| Preparation time | At least 30% median reduction across developers |
| Reader comprehension | At least 4 of 5 readers identify both what was built and what was learned |
| Unsupported claims | Zero in approved stories |
| Privacy | Zero unintended disclosures |
| AI correction burden | Record edits and rejected claims |

These are hypotheses to test. The pilot has not run and no baseline or results are available. Treat unintended disclosure or invented achievements as release blockers.

## Primary journey

Choose a period, review captured work, add missing context, draft a story manually or with optional AI assistance, inspect sources, edit or reject claims, approve the story, preview the public version and explicitly publish. Approval alone leaves the draft private and any previously published version unchanged.

A Progress Story ties the period and owner to selected source records, claims and evidence references, edits, approval state, visual presentation and publication settings. Each surface must reflect the version it displays. This is a conceptual model, not a database schema.

## Competition MVP

| ID | Requirement | Acceptance check |
|---|---|---|
| R1 | Authorize selected repositories through a read-only GitHub App and ingest commits, pull requests and repository metadata. | Verified installation and selection start the automatic 90-day import. Closing the browser does not interrupt processing. Later updates require **Sync now**. A paginated sync completes, a retry creates no duplicate activity and a rate limit or interruption produces a visible recoverable state. |
| R2 | Present a private engineering timeline. | Selecting a period shows the relevant dated events with repository and source context. An empty range and a failed sync look different. |
| R3 | Capture manual work notes with minimal input. | A short debugging, research or design note can be included in the period without a linked commit. It remains labeled as self-reported. |
| R4 | Save a YouTube video, article or documentation page through a Chrome extension. | Only a user action saves the current resource. Capture URL, available title, site and available video/channel metadata, with optional selection and notes. Missing optional metadata does not block saving. No history analysis. |
| R5 | Organize resources on a learning dashboard. | Classify as learning material, technical reference or project inspiration. Support Saved, In Progress and Studied. Studied is self-reported. A new save defaults to Saved and cannot by itself justify a learning claim. |
| R6 | Offer optional BYOK-only Gemini drafting of a structured Progress Story from author-selected inputs on demand or in batches, only at the author’s request. | Check output shape and every evidence ID against the author's selected records. Reject unknown or unrelated references. Empty inputs produce no invented claims. Provider failure preserves sources and permits retry. |
| R7 | Give authors control over accuracy and approval. | Inspect supporting records and provenance per claim. Edit or reject a claim and approve the revised draft. Rejected text stays out of reports. Check meaning even when IDs exist. |
| R8 | Produce a visual progress report. | A reader can distinguish building from learning and see the period and relevant context. Preview reflects author edits. Check the responsive template, timeline, project grouping and provenance indicators. |
| R9 | Keep stories private by default. Require a separate publication action after approval to activate a shareable link. | Before publication an anonymous visitor cannot read the story. After publication the link shows only the reviewed public content. Private source details stay hidden. Even an approved revision stays private until explicitly republished. |
| R10 | Protect data across the journey. | Another account cannot read private records. GitHub App private keys, installation credentials and other sensitive GitHub credentials stay server-side. User Gemini keys stay local to the browser for storage. Inspect minimized provider payloads and anonymous responses. Verify disconnect stops imports and deletion follows the agreed retention policy. |

### Period selection (R2, R6, R8)

On first use, detect and suggest the browser timezone. Let users configure it. Store timestamps in UTC and use the selected timezone for calendar boundaries, daily and weekly groupings and Progress Story summaries.

| Range | Included period |
|---|---|
| Today | Local midnight until now |
| Yesterday | Previous complete local calendar day |
| Last 24 Hours | Rolling 24 hours ending now |
| This Week | Monday at local midnight until now |
| Last 7 Days | Rolling seven days ending now |
| Custom Range | User-selected start and end dates, both inclusive |

### Account and repository access (R1, R4, R10)

Use one GitHub App for two separate flows with distinct permissions. GitHub is the only MVP sign-in option. The Chrome extension authenticates against the same DevPulse account as the web app.

1. **Continue with GitHub** — GitHub authenticates the user and DevPulse establishes its own account session. Sign-in alone grants no repository access.
2. **Connect GitHub** — The user installs the DevPulse GitHub App and selects repositories. Synchronization uses installation access tokens and can access only explicitly authorized repositories.

Discuss the trade-offs with the owner before considering a separate OAuth App.

Request only the minimum read-only GitHub App permissions. Never request write access for ingestion. Users explicitly select public repositories and may include private repositories with explicit authorization. They can add or remove selections later.

Support public and private repositories owned by individuals and organizations. Show ownership type, visibility, the developer’s access level and DevPulse authorization status. Before synchronization verify individual GitHub access, installation authorization including required organization approval, and explicit DevPulse selection. Stop safely if any condition cannot be verified.

- **Commits** include SHA, message, author, timestamp, repository and relevant source links.
- **Pull requests** include title, description, author, status, creation and update timestamps and relevant source links.
- **Repository metadata** includes name, description, language, visibility and default branch where available.

Private activity may inform private stories. Never automatically publish private repository names, commit messages, source links or other sensitive details.

### Synchronization (R1–R2)

- **Initial import** — Start automatically after installation and repository selection. Continue server-side after browser closure. Default to 90 days. Show actual imported coverage and distinguish missing coverage from inactivity. Older history requires a separate explicit backfill. Show progress and status, recover from interruptions and allow retries without duplicating records.
- **Subsequent imports** — Only **Sync now** fetches new or updated activity since the last successful sync. Display that timestamp, show recoverable failures and allow retry without advancing the timestamp on failure.
- **Timeline** — Show synchronized activity in the private engineering timeline. Existing stories keep their selected content.

- **Branch scope** — Combine verified personal commits on the default branch with the developer’s own open, closed and merged pull requests and their associated commits. Deduplicate across paths. Do not crawl every branch. Tell users that standalone work on other branches without a pull request may be missed.
- **Attribution** — Prioritize GitHub-resolved commit authors and reliably established co-authors. Attribute pull requests to their creators. Committing on another’s behalf, merging, repository ownership and team membership alone do not establish authorship. Keep unmatched or team activity unattributed or contextual. Never automatically use it to support personal achievements.

### Intentional capture (R4–R5)

On explicit save, record the URL, available title, website or domain, identifiable resource type and saved timestamp. Include YouTube video ID, channel and thumbnail where available. Selected text and personal notes are optional. Missing optional metadata must never block a save. Exclude browser-history monitoring and continuous surveillance. Require neither YouTube transcripts nor full-page scraping. Studied reflects the user's report and carries no independent verification.

### Generation and instructions (R6–R7, R10)

AI is optional. Without a key or any AI request, users can capture GitHub activity, save learning resources, write manual notes and create, edit, approve and publish Progress Stories.

Use the Google Gemini API initially with a small replaceable provider abstraction. Only the author can initiate on-demand or batch generation. Never call AI automatically on a GitHub event or resource save. Minimize input to selected records, avoid unnecessary regeneration of unchanged content and limit input, output and usage. Preserve selected sources for retry after provider failure.

Before every request, explain that selected content will be sent to Google Gemini. Provide an accurate summary of or link to the applicable provider data-handling terms. Let authors inspect and choose the records to send. Show the instructions and let the author edit them or add context. Allow regeneration with revised instructions. Prompts cannot override validation, evidence requirements, provenance or output safeguards.

### Claims and provenance (R3, R5–R9)

| Origin | Required treatment |
|---|---|
| Platform-captured record | Keep traceable evidence for imported GitHub commits and pull requests. Limit platform attribution to the facts captured. |
| AI-generated claim | Link each claim to supporting records. Validate that every ID belongs to the author's selected inputs and that the records support the meaning of the claim. Reject unsupported claims even when IDs exist. |
| User-authored claim or note | Preserve its origin and label it user-reported. The author is responsible for truthfulness. DevPulse must never present it as independently verified. |
| Materially user-edited AI claim | Label factual changes user-edited. Do not attribute the full changed statement to platform evidence. Retain applicable links after minor editorial changes that preserve meaning. |

Never invent numbers, performance gains, shipped features or completed learning. An open pull request does not establish shipment. A saved resource does not establish study. Approval does not change provenance.

### Presentation and publication (R7–R9)

Use one polished, responsive template with an editable header and overview, **What I built**, **What I learned**, a chronological activity timeline, project grouping and evidence and provenance indicators. Authors can edit, hide and rearrange sections and preview the result before publishing. Readers must be able to distinguish platform records from self-reports. Keep the dashboard, visual report and public page consistent for the same version while respecting visibility choices. Refine visuals as the core journey matures.

#### Curated snapshots and versioned publishing (R2, R7–R9)

1. A Progress Story is a curated snapshot. Publishing an approved story creates an identifiable public version.
2. Further edits create a private revision. Authors explicitly select any new activity to include. Synchronization and editing leave the published version unchanged.
3. The author must review and approve the revision, then explicitly republish it. Until that action or unpublishing, visitors continue to see the previous version. Republishing replaces it at the same public link unless the author explicitly changes publication settings.
4. Unpublishing immediately disables public access while preserving the private story.

### Disconnect, unpublish and delete (R1, R5–R10)

Explain the consequences and require confirmation before destructive actions.

| Action | Expected effect |
|---|---|
| Disconnect GitHub | Immediately stop future synchronization, revoke or remove stored authorization credentials and disable or remove any associated webhooks. Keep imported records and private stories. Require a separate explicit action to delete imports. Apply this separation to future integrations too. |
| Unpublish a story | Immediately disable public access through the link. Keep the private story and require explicit republication. |
| Delete a source | Remove it from the dashboard and future generation. Preserve unrelated notes and stories. For existing story dependencies, explain both choices below and require confirmation. |
| Delete an account | Disable public pages, revoke integrations and initiate permanent deletion of personal data. Define backup and log retention before release. Do not promise immediate erasure of every backup without a technical guarantee. |

For a source used in a story, identify affected versions and explain backup retention and delayed expiry before confirming either action.

1. **Remove everywhere** — Withdraw affected public stories, delete the source and dependent evidence and remove its representations. A corrected revision requires review, approval and explicit republication.
2. **Retain in existing stories** — Only with explicit consent, preserve the approved representation in existing stories. Remove the underlying source from active use. Do not use the retained copy as new evidence or future generation input.

### Cost and AI access (R6, R10)

**Hard MVP constraint** — Zero recurring infrastructure or API cost to the owner. Use Vercel for live web deployment and free services for the database, background work and other needs. No mandatory paid dependencies or paid API usage. The owner's computer need not stay online. Optimize speed and reliability within free limits. Architecture review must verify quotas, restrictions, performance and potential charges before service selection.

- **MVP access** — Gemini generation requires the user’s own key. No shared DevPulse allowance is available. Shared access is deferred until funding is available and provider terms, privacy and quota controls have been reviewed.
- **Bring your own key (BYOK)** — One active Gemini API key per signed-in DevPulse account per browser profile. Isolate accounts within a profile. Different browser profiles have separate storage. Keep keys in memory by default. Persistence requires explicit opt-in and protected browser storage. Never persist plaintext keys, store keys on DevPulse servers or synchronize them across devices. Users can remove or replace their keys at any time.
- **Disclosure** — Before each request, explain that BYOK does not guarantee privacy. Tell users their key stays on the device for storage, browser-local storage is not an encrypted password vault and keys do not sync. Explain local removal and revocation through the provider.
- **Protection** — Keep AI credentials out of logs, frontend bundles and extension code. Protect against XSS and accidental disclosure. Architecture review must assess direct browser-to-Gemini requests so user keys can bypass DevPulse servers, including provider and security constraints.

## Example for review

Synthetic input includes a commit fixing pagination, a saved tutorial and a note describing a local experiment. The draft can describe the fix and attribute the experiment to the author. It cannot claim the tutorial was completed, the fix shipped or latency improved. Reject the experiment, approve the revision and confirm the public preview omits the note and sensitive repository details.

## Boundaries

Secondary only if the primary journey is ready — portfolio iframe, editable LinkedIn and X drafts and advanced exports such as Markdown, JSON, visual downloads and reusable AI context. Social sharing should use links or attachments. Live embeds target portfolio sites.

Deferred — scheduled automatic synchronization, continuous webhook ingestion, real-time activity updates, Google sign-in, GitHub Issues, a template marketplace, complex visual customization, elaborate graphics and decoration, LeetCode, Codeforces, Resume Studio, LaTeX templates, AI resumes, job-description matching and advanced career analytics. See [technical questions and dependencies](roadmap.md) for architecture review.

## Related product guidance

[Vision](product-vision.md) → [Workspace and Developer Profile](product-experience.md) → [prototype walkthrough](prototype-brief.md). The [PX decisions](decision-log.md) describe presentation and retain the approval and publication rules above.

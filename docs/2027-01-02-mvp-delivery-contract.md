# DevPulse delivery contract · January 26, 2027

**Owner direction recorded January 2, 2027.** All five inputs must work in one private, evidence-backed Progress Story journey by submission. An input counts only when a user can record genuine activity, reload it, inspect its origin and decide whether to include it. A mock, link-only placeholder or planned adapter fails that gate.

## Scope and baseline

This dated owner instruction changes the January delivery target. The approved [PRD](PRD.md) deferred LeetCode and Codeforces and did not require GeeksforGeeks. For this submission all three are mandatory alongside GitHub and Chrome. Preserve R1–R10, [principles](product-principles.md), [D01–D23 and AD01–AD08](decision-log.md). Record formal PRD reconciliation with owner and mentor before implementation. Do not infer technical approval from the scope change.

At 9e7d72c the private workspace and capture foundations exist. [Foundation 53303816447](https://github.com/shubhamrawat090/devpulse/actions/runs/53303816447) passed disposable PostgreSQL migration and synthetic execution checks. The [admission review](../evidence/reviews/2027-01-02-guarded-admission-leasing-readiness.md) accepted a sequence only. Live imports, browser-independent delivery and the combined flow remain unverified. Everything below is a requirement or proposal.

## Five mandatory inputs

These boundaries come from the owner brief. No platform was contacted for this plan. Before enabling access, record current official terms, allowed fields, quotas and verification date. Apply stricter restrictions if necessary and escalate any conflict immediately.

| Input | Trigger and permitted path | Minimum evidence of delivery |
|---|---|---|
| GitHub | Official read-only GitHub App. Sign-in is separate from installation, individual access, organization approval and explicit repository selection. Automatic initial 90-day import, then Sync now only. | Selected commits and pull requests with repository metadata, verified attribution and contextual contributions separated. Resume after browser closure. No code bodies or credential payloads. |
| Codeforces | User confirms a public handle and explicitly requests import. Fetch structured submission metadata through the official public API only. No source code, scraping or scheduled polling. | Show problem, submission time and verdict. Distinguish attempts from accepted results. Label handle association as user-confirmed unless independently proven. |
| LeetCode | Default to manual entry of problem reference, date, outcome and optional reflection. Preview and explicitly confirm before saving. | Persistent LeetCode activity with user-confirmed label. No unofficial scraper, hidden requests or undocumented GraphQL. |
| GeeksforGeeks | User manually enters problem or practice details, date and outcome, reviews and confirms. | Persistent GeeksforGeeks activity with user-confirmed label. No scraping, page extraction, background collection or other non-human collection. |
| Chrome extension | Manifest V3. Explicit current-tab action, preview and Save for permitted resources. Optional selected text and annotation, plus standalone personal notes. | Save an article, documentation and YouTube resource with optional metadata missing. Save a personal note without page data. No history permission, passive monitoring or automatic submission. |

For both manual providers support cancel, correction and duplicate warning. Ask users to supply their own descriptions, never solutions or copied problem statements. No link fetching, profile verification or DOM parsing. Route restricted practice pages to blank manual forms even from Chrome. Supported access would require separate evidence and review before replacing either path.

For Codeforces enforce **at least two seconds between outbound requests** across users, replicas, pages and retries through one coordinated sender. Fail closed if coordination is unavailable. Honor longer provider delays, back off on throttling, bound retries and expose partial progress. No request burst after restart. A manual note cannot substitute for the official API import.

## Proposed activity and execution boundaries

- Normalize a private projection over existing sources. Carry server-resolved owner, source ID, provider, activity kind, provider record ID or client retry key, event time with precision and zone, recorded time, minimal display fields, attribution, provenance, confirmation time where applicable and revision link. Preserve date-only input without inventing a time. Use the PRD period and timezone rules.
- Keep API-imported facts, user-confirmed practice, explicitly captured resources and self-reported notes distinct. Editing an imported claim creates a linked user correction. Never turn a saved URL into study, a submission into a solve, or a trailer alone into verified authorship. Learning starts Saved. In Progress and Studied remain self-reported.
- Adapters validate only their own inputs and return bounded typed facts or sanitized failures. Reuse owner-scoped capture, retry protection and evidence links. Propose deduplication by owner, binding, provider, kind and stable external ID. Preserve multiple attempts. Manual retries reuse a key, changed intent conflicts and intentional repeats remain possible. Keep private request fingerprints server-keyed. No cross-owner aggregation.
- Follow the [architecture](architecture/architecture.md) and [store proposal](architecture/postgres-execution-store-design.md). PostgreSQL owns ordered admission, generation checks, leases, fences, page effects and checkpoints. Verify grants outside transactions and recheck under ordered locks. Reject stale workers. Commit effects and progress together. An opaque wake conveys no authority. Keep deliberate manual capture usable during import outages.
- The current synthetic-only constraints cannot store real provider effects. Review additive mappings, source retention and writer roles before real ingestion. Do not fabricate GitHub connections for Codeforces. Decide how handle bindings, independent revocation and provider quotas fit the execution model. No second application pool. Chrome needs reviewed capture-only authorization, account confirmation, expiry and revocation on switch. Never copy cookies or GitHub credentials.

## Critical path and decisions

The schedule is high risk. The owner checks capacity and evidence daily. Escalate a missed gate the same day with the failing case, remaining time and owner decision. Cut decoration and optional enhancements first. No input, consent step or privacy check may be traded for time.

| Target | Required exit evidence |
|---|---|
| Jan 3–5 | Owner and mentor reconcile scope. Resolve fixture plan/window, proof expiry and generation, canonical intent, uncertain commit, round deadline and lease budgets. Obtain implementation approval. Demonstrate isolated admission replay and ownership races in guarded CI. |
| Jan 6–8 | Demonstrate one claimant, fenced takeover, renewal, page rollback and recovery. Review real-effect mapping, erasure, provider permissions, Chrome grant and ₹0 worker feasibility. Show both manual practice forms persist privately. |
| Jan 9–12 | Demonstrate authorized GitHub import and manual incremental sync, interruption recovery, Codeforces pacing and retry. Show Chrome resource and note capture into the same account. All five inputs reload with provenance. |
| Jan 13–16 | Pass combined timeline, period filtering, learning status, evidence selection, manual drafting, correction, rejection, approval and responsive report checks. Start consented pilot after isolation passes. |
| Jan 17–19 | Demonstrate publication, republication, withdrawal and deletion. Review pilot findings and deployment eligibility. Freeze features at the end of Jan 19 against a recorded revision. |
| Jan 20–22 | Fix release blockers only. Rerun regression and isolation suites. Rehearse encrypted backup restore in isolation and verify quota failure and safe recovery. |
| Jan 23–25 | Complete two timed walkthroughs from a clean setup, including one interrupted import. Reopen the submission package, verify links, evidence and redactions, record release SHA and obtain owner sign-off. |
| Jan 26 | Submit by the organizer deadline. Verify receipt, accessible permitted artifacts and known limitations. Record unmet gates as incomplete. |

## Blockers and safe responses

- **Provider access** — resolve GitHub PR window timestamp, authorization freshness and organization consent. Pause and reconnect on revocation. Preserve prior history under D13. If GitHub approval or Codeforces access fails, retain queued work and flag the mandatory input as blocked. Never substitute scraping.
- **Hosting and cost** — prove independent wake-up, database performance, permissions, terms, retention and combined ₹0 recurring owner cost under retries. No production provider selected. Hosted Cloudflare remains deferred. Without approval keep a local rehearsal only and mark hosted and closure guarantees unmet.
- **Extension distribution** — check organizer rules and installation instructions early. Consider reviewed unpacked distribution only if permitted. A web form alone cannot satisfy Chrome. If permissions fail, retain drafts privately and prompt for deliberate retry.
- **Privacy and AI** — hosted AI stays disabled and D24 unapproved. Use manual drafting. Block publication on evidence leakage, invented claims or failed isolation. Escalate unmet PRD checks separately. Never publish private examples to meet a deadline.

## Acceptance and release checklist

Record pass, fail or not run per case with revision, environment, reviewer and sanitized evidence. These are future checks.

- [ ] **Integration** — selected and unselected repositories, revoked grants, paginated commits and PRs, ambiguous authorship, closed browser, incremental replay. Concurrent Codeforces handles and throttled retries maintain spacing and store no source. Both manual forms save only after confirmation with zero provider traffic.
- [ ] **Persistence** — reload and restart after each input. Repeat a request, lose an acknowledgment, inject a partial write and resume without duplication. Exercise independent PostgreSQL sessions with bounded lock barriers and unchanged disposable guards. Verify no stale fence or generation advances a checkpoint.
- [ ] **Multi-tenant** — two accounts use identical references and retry keys. Attempt foreign reads, edits, replay, publication and deletion. Match missing responses. Switch accounts during extension retry and disconnect mid-import. No data crosses accounts. Pass synthetic isolation before real private imports.
- [ ] **Security** — inspect permissions and network traces for idle browsing, denied access and cancelled saves. Reject forged owners, provenance, expired grants, malicious URLs, oversized selections and hostile titles. Check logs, browser storage, exports and public responses for private fields.
- [ ] **End to end** — one author selects evidence from all five inputs in one period, including a resource and note. Verify timezone edges and self-report labels. Reject a false claim, edit and approve privately. Publish separately. Check anonymous views before publication, after later edits, explicit republication, withdrawal and source deletion.
- [ ] **Freeze and rehearsal** — pin candidate and rollback procedure, record CI and pilot results against PRD targets, rehearse first-use setup and reader comprehension, verify restore and cost gates, and repeat affected checks after each blocker fix. Confirm organizer cutoff and timezone, package size, redaction, hashes and submission receipt using the [evidence plan](evidence-pack-plan.md).

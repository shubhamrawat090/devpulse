# DevPulse architecture

## 1. Status and recommendation

**APPROVED — December 30, 2026.** The project owner and technical mentor approved this architecture, including AD01–AD08. [Review record and conditions](../../evidence/reviews/2026-12-30-architecture.md). Implementation was authorized at approval. See the [identity checkpoint](../../evidence/sessions/2026-12-31-milestone-3a.md) for subsequent work. The [PRD](../PRD.md), [decision log](../decision-log.md) and [roadmap](../roadmap.md) remain authoritative for scope, decisions and delivery.

**Owner-approved direction** — AD07 favors a Next.js and TypeScript modular monolith with PostgreSQL. The product must deliver a private capture → curate → approve → publish journey without AI. Hosted AI stays disabled. The ₹0 recurring budget covers the whole service.

**Proposed recommendation** — Keep one codebase and transactional core. Deploy the web application and bounded job handlers from the same modules, with a separately distributed Chrome extension. A separate SPA and API add session and deployment boundaries. Microservices complicate atomic publication and recovery without a demonstrated scaling need. Extract a module later only if measured workloads warrant it.

## 2. Architecture diagram

**Proposed recommendation** — Arrows represent permitted interactions. Database nodes are logical boundaries within PostgreSQL. The generation capability has no active provider connection.

```mermaid
flowchart LR
    A[Author] --> W[Web application]
    E[Chrome popup and worker] --> C[Scoped capture API]
    W --> S[Authenticated application services]
    C --> S
    S --> G[GitHub authorization]
    G --> H[GitHub]
    S --> J[(Jobs and checkpoints)]
    S --> X[Durable execution provider pending]
    X --> B[Bounded import handler]
    B --> J
    B --> G
    B --> P[(Private records)]
    S --> P
    P --> R[Story revisions and evidence]
    S --> R
    R -.-> D[Optional generation disabled]
    R --> V[Approval and disclosure review]
    V --> U[Explicit publication]
    U --> Q[(Sanitized versions and active pointer)]
    T[Visitor] --> O[Public read service]
    O --> Q
```

## 3. Application modules

**Proposed recommendation** — Use strict TypeScript, Next.js App Router with thin Route Handlers and server-only integration adapters. Validate external input at runtime. Each module controls its own writes. Pass explicit response objects across boundaries.

| Module | Responsibility and limit | Requirements |
|---|---|---|
| Identity | Accounts, timezone, sessions and capture grants. Sign-in cannot start imports. | R1, R4, R10 |
| GitHub | Installation verification, repository eligibility and token issuance | R1, R10 |
| Sync and activity | Jobs, coverage, attribution and timeline. Never mutate stories. | R1–R2 |
| Learning and notes | Explicit capture, dated status and self-reported context | R3–R5 |
| Stories and evidence | Revisions, source snapshots, claim support and review | R6–R8 |
| Generation | Optional candidate draft only. No independent selection, approval or publication. | R6–R7 |
| Presentation and publication | One responsive template, private preview, public projection and withdrawal | R8–R10 |
| Privacy and operations | Deletion dependencies, redaction, recovery and sanitized diagnostics | R10 |

## 4. Authentication and GitHub authorization

**Owner-approved direction** — D08 and D20 require one GitHub App, two distinct grants and server-only GitHub credentials.

**Verified technical fact** — GitHub documents [user authorization with PKCE](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app), [setup callback spoofing](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/about-the-setup-url) and [installation tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app) with one-hour expiry and repository scoping for supported installations. See also [installation access checks](https://docs.github.com/en/rest/apps/installations). GitHub’s [user token refresh guide](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens) confirms that `scope=offline_access` requests an expiring user access token (8 hours) and a refresh token (6 months) without granting additional GitHub API permissions.

**Proposed recommendation**

1. **Continue with GitHub** uses `scope=offline_access`, single-use `state`, PKCE, a registered callback and server exchange. Resolve the authenticated user by stable GitHub ID. Rotate an opaque DevPulse session, store only its digest and expiry, and issue a Secure, HttpOnly, SameSite cookie. Check origin, CSRF and ownership on mutations.
2. **Connect GitHub** binds a pending installation attempt to the current account. Recheck identity after return. Match the installation against the app and user-accessible installations. Treat the callback ID only as a hint. A pending organization request grants no access.
3. Keep the app private key in protected server configuration. Use a short-lived app JWT to mint narrowly scoped installation tokens for sync. Reissue only after revalidation. Keep short-lived access tokens invocation-local, outside job payloads, workflow results, telemetry and browser responses.
4. On account switch or logout revoke applicable sessions and extension grants and clear client state. Browser closure alone does not revoke an installation. Disconnect invalidates the account connection and active jobs immediately, removes applicable authorization credentials and preserves history under D13. Avoid revoking another member's shared installation.

### AD08 — GitHub refresh-token custody

**Owner-approved direction** — Preserve individual authorization for browser-independent imports. Encrypt GitHub user refresh tokens before database persistence. Keep the encryption key outside the database in protected server configuration. Refresh user access tokens only when necessary. Rotate refresh tokens atomically under concurrent jobs. Keep short-lived user and installation access tokens out of durable job records, workflow payloads, results and logs. Never expose refresh tokens to those surfaces either.

Revalidate the individual’s repository access before synchronization. Installation access alone is insufficient. If the refresh token is missing, expired or invalid, or individual authorization cannot be verified, pause synchronization and require reconnection. On disconnect, stop work, revoke applicable credentials and delete stored refresh tokens. AD08 applies only to GitHub. Gemini BYOK keys remain browser-local for storage and must never be persisted server-side.

**Proposed recommendation** — Serialize refresh per user grant across all installations and jobs. Only one worker may initiate rotation. Others wait and recheck grant state. Atomically replace the encrypted refresh token and its version only if the expected grant is still active and unchanged. Disconnect invalidates that version so a late response cannot restore access. Discard and revoke any superseded credentials where applicable.

The provider call and database commit cannot be one atomic transaction. If rotation succeeds remotely but the replacement cannot be saved, or the result is uncertain, block further use of the old credential and require reconnection. Never replay an uncertain refresh as an ordinary job retry.

**Open decision** — Choose the session library, expiry, recovery, encryption-key rotation procedure, refresh coordination mechanism and revocation failure handling.

## 5. Repository selection and organization access

**Owner-approved direction · AD01** — Support personal and organization repositories, both public and private. Show owner type, visibility, developer access level, installation or organization approval state and DevPulse selection. Never infer consent from visibility. Never automatically publish private activity.

**Owner-approved direction · AD01** — During selection, require explicit confirmation for each organization-owned repository.

> I confirm that I am authorized to share the selected repository's relevant activity and metadata with DevPulse.

This supplements GitHub authorization. Individual repository access, any required organization approval, installation permissions and explicit DevPulse selection remain mandatory.

**Proposed recommendation** — Compute eligibility as the intersection of current individual access, installation access including organization approval and explicit account selection. Compare stable repository IDs across GitHub’s user-visible installation repositories and installation inventory. Treat unknown permissions as unverified. Check before sync, on resumed work and before committing affected batches. Stop affected work on denial, suspension, deselection or uncertainty. Bind writes to the current authorization generation so stale workers cannot commit after disconnect.

**Verified technical fact** — Minimum read permissions documented for [repository metadata](https://docs.github.com/en/rest/repos/repos#get-a-repository), [commit listing](https://docs.github.com/en/rest/commits/commits#list-commits) and [pull requests](https://docs.github.com/en/rest/pulls/pulls) are Metadata, Contents and Pull requests respectively. Contents read can expose more than commit metadata. Restrict adapter operations and exclude write, Issues and administration permissions.

**Open decision** — Confirm access-level derivation, organization restrictions, recheck frequency and safe handling of shared grants. Without continuous webhooks, external revocation may only become visible at the next verification. Distinguish pending, denied and temporarily unverifiable states.

## 6. Background synchronization and recovery

**Owner-approved direction · AD02, AD04** — Start the 90-day initial import automatically after verified selection. It must continue after browser closure. Use durable server-side execution and PostgreSQL job records. Subsequent updates require **Sync now**. Older coverage requires explicit backfill. No recurring sync, continuous webhook ingestion or owner machine.

**Open decision · Implementation note** — Confirm which PR timestamp determines inclusion in the initial 90-day window (`created_at`, `updated_at` or a lifecycle event such as `closed_at` or `merged_at`). A PR opened earlier but merged within the window illustrates the difference. Incremental sync ordering by update time does not settle this initial import rule.

**Proposed recommendation** — A job table stores progress but cannot execute work. Require durable acceptance by the executor and a recovery path for failed dispatch. Browser polling observes status only.

1. Commit selection, job and dispatch intent together. Hand off a stable job ID to a trusted server-side executor. Use authenticated, idempotent delivery. Reconcile uncertain acknowledgments by job ID. Require provider-backed redelivery or another verified event-driven recovery mechanism for the commit-to-dispatch gap. Never report running solely because a row exists.
2. Claim one active job per account connection with a lease and increasing fencing value. Recheck the three grants. Split by repository, activity type and bounded pages. Fetch outside transactions. Upsert records and advance the checkpoint atomically only under the current lease and connection generation.
3. Capture an upper boundary at start. For updates overlap the previous successful boundary. Follow [GitHub pagination](https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api). Reconcile recent commit identities for late arrivals and rewritten history. Page PRs in descending update order across all states, checking creator and overlap. Refresh status and membership on changes. Do not assume PR listing supports commit-style time filters.
4. Persist progress, page position, covered intervals, attempts, retry eligibility and last safe boundary. On transient errors use capped exponential backoff with jitter and provider-supported delayed continuation. Respect [GitHub rate-limit headers](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). Apply AD08 before retrying. Pause and require reconnection if authorization is invalid or unverifiable. Exhausted retries require an explicit recovery action.
5. Expose queued, running, waiting, paused for reconnection, partial, failed, cancelled and completed states. Show successful coverage per repository and activity type. Advance overall last success only after all required units finish. Distinguish uncovered history from an empty interval. Retry the same interrupted job without starting an unrelated sync.

**Verified technical fact** — [Vercel Workflows](https://vercel.com/docs/workflows/pricing) lists 50,000 monthly Hobby events and separate data-written limits. Hobby lacks post-run payload retention. [Netlify Background Functions](https://docs.netlify.com/build/functions/background-functions/) acknowledges invocation asynchronously and runs for up to 15 minutes with limited retries. Provider acknowledgment does not establish import completion.

**Open decision** — Evaluate Workflows for durable continuation versus Netlify for bounded asynchronous slices with explicit chaining. Test lost acknowledgments, crash before dispatch, duplicate delivery, long quota waits and provider exhaustion. Netlify retries alone do not establish durable recovery. Reject any design that requires the developer to reopen a tab for normal completion. Neither provider is approved.

## 7. Personal contribution attribution

**Owner-approved direction · AD03, AD05** — Combine GitHub-resolved personal default-branch commits with the user's own open, closed and merged PRs and their associated commits. No independent crawl of every branch. Disclose that standalone work on branches without PRs may be missed.

| Signal | Owner-approved treatment |
|---|---|
| Resolved commit author | Attribute by stable GitHub identity. |
| Co-author | A `Co-authored-by` trailer alone never verifies contribution. Require a reliable identity match to the authenticated GitHub user. Otherwise classify the activity as contextual or unattributed. |
| PR creator | Attribute the PR to its creator. Evaluate each associated commit independently. |
| Committer, merger, owner or team member alone | Never sufficient for personal contribution. |
| Other team activity or unmatched author | Contextual or unattributed. No automatic personal achievement claim. |

**Proposed recommendation** — Deduplicate on account, repository ID and SHA. Preserve separate default-branch and PR membership links. A teammate's commit inside the user's PR remains contextual. Importing the same SHA on merge must not double-count it.

**Verified technical fact** — [GitHub PR commits](https://docs.github.com/en/rest/pulls/pulls#list-commits-on-a-pull-request) caps this listing at 250 commits. **Open decision** — Verify a bounded PR-specific reconciliation strategy for larger PRs and inaccessible fork heads. Flag incomplete coverage instead of claiming completeness. Confirm which independent identity signals reliably establish co-authorship and treatment of older commits in recently updated PRs.

## 8. Chrome extension

**Owner-approved direction** — D02 and D10 require intentional capture only. No history, surveillance, mandatory scraping or transcript extraction.

**Proposed recommendation** — Use Manifest V3 with [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), scripting, identity, restricted storage and only the DevPulse API host. An on-demand script extracts URL, available title, domain, type and optional selection. Include available YouTube ID, channel and thumbnail. Preview sensitive URL parameters, notes, category and selected text before explicit Save. Missing optional metadata never blocks capture. Default to Saved. In Progress and Studied remain self-reported.

**Proposed recommendation** — Use [Chrome Identity](https://developer.chrome.com/docs/extensions/reference/api/identity) for a DevPulse authorization code with PKCE, state and exact extension redirect. Confirm the signed-in account and issue a short-lived capture-only credential. Restrict [session storage](https://developer.chrome.com/docs/extensions/reference/api/storage) to trusted extension contexts. Validate worker messages and reauthenticate on expiry. Revoke grants on logout or switch. Never copy web cookies, GitHub tokens or Gemini keys. Keep retries idempotent across worker restarts.

**Open decision** — Confirm reconnect UX and competition acceptance of unpacked distribution before assuming zero distribution cost.

## 9. Domain and evidence relationships

**Proposed recommendation** — Use relational integrity for private ownership and preserved evidence. This is a conceptual model, not an approved schema.

| Records | Owner, relationships and invariants |
|---|---|
| Account, GitHub identity, sessions, extension grants | One stable GitHub identity per account. Expiring, revocable session and grant records belong to that account. |
| Installation, connection, repository selection | Installation may serve multiple members. Each account has its own verified connection and unique repository selections. |
| Job, coverage, checkpoints | Connection owns jobs. A checkpoint belongs to a job, selected repository and activity category. Coverage persists across jobs. |
| Source, commit, PR, learning resource, note | Account owns a common source identity and typed detail. Keep PRs unique by account, repository and number. Keep save and status-change dates distinct. |
| Story, revision, section | Account owns story. Number revisions uniquely within it. Keep period, timezone, ordered visible sections and edits revision-specific. |
| Story source, claim, evidence link | A revision explicitly selects a minimal source snapshot. Each evidence link joins a claim and selected snapshot from that same account and revision. |
| Approval, publication, published version | Approval binds the exact revision. A stable publication points to at most one active sanitized version derived from an approved revision. |

**Proposed recommendation** — Enforce composite ownership references, unique source selections and claim links. Index account/time, account/repository/time, learning status, story/revision, reverse evidence dependencies, pending jobs, session digests and public identifiers. Evaluate row-level security with transaction-scoped identity and pooled connections. Use UTC instants, IANA zones and local calendar boundaries for D07. Convert inclusive dates to an exclusive next-day end. Keep rolling windows distinct from calendar days.

**Owner-approved direction** — D12 requires semantic support. Imported facts retain provenance, generated claims require selected evidence, personal notes remain user-reported and factual rewrites become user-edited. Preserve valid references after stylistic edits. An open PR cannot establish shipment. A save cannot establish study.

**Proposed recommendation** — Check structure, ownership, selection, attribution, dates, quantities and source status before author review. Reject unsupported verified labels and flag ambiguous interpretation. Approval cannot convert self-reports into verified facts. No automated guarantee of arbitrary natural-language truth is assumed.

## 10. Revisions and publication

**Owner-approved direction** — D05, D17, D19 and D23 keep stories curated and private by default. Sync changes the timeline only. Authors explicitly select additions for a private revision. Use one responsive template with overview, building, learning, timeline, projects and provenance. Support editing, hiding, ordering and preview.

```mermaid
flowchart LR
    D[Private draft] --> R[Author review]
    R --> A[Approved revision]
    R --> D
    A -->|Explicit publication| V[Sanitized immutable version]
    V --> P[Active public pointer]
    A -->|Further edits| N[New private revision]
    N --> R
    P -->|Unpublish| W[Public access disabled]
```

**Proposed recommendation** — Authorize the exact revision and preview, recheck evidence and deletion state, construct a public allowlist and atomically replace the pointer with a stale-write guard. Approval alone leaves the old version visible. Retain the stable link unless deliberately changed. Restrict anonymous reads to the active sanitized projection through a separate role or view. Never serialize private objects and hide them in the UI. Exclude private repository details, hidden sections, source identifiers, credentials and unapproved links.

**Proposed recommendation** — Check publication state on every request including metadata and previews. Disable shared caching and stale delivery of revocable content. Immediately deactivate on withdrawal and retain the private story. Third-party copies and screenshots cannot be recalled. Require explicit approval and republication for rollback.

## 11. Deletion, backups and recovery

**Owner-approved direction · AD06** — Explain affected stories, public consequences, backup retention and delayed expiry before confirmation. Remove the source from dashboards and future generation in either case.

| Explicit choice | Effect |
|---|---|
| Remove everywhere | Withdraw affected public stories first. Delete the source, dependent evidence and affected representations without silently editing a live snapshot. Require corrected revision, review, approval and explicit republication. |
| Retain in existing stories | Preserve only the approved representation in existing stories with explicit consent. Remove active source access and disallow reuse as new evidence or generation input. Preserve provenance without a live source link. |

**Proposed recommendation** — Serialize deletion against publication and imports. Block new dependencies during cleanup and prevent inadvertent reimport. Preserve unrelated records. Account deletion immediately disables publication and sessions, revokes integrations and starts permanent deletion. Disconnection alone preserves imported history.

**Owner-approved direction · AD07** — Use native recovery where available and separate encrypted logical exports outside production and GitHub. Perform one manual isolated restoration rehearsal before January 26, 2027. Defer automated monthly restoration testing.

**Proposed recommendation** — Verify export integrity and separate key access, restore into isolation, reconcile deletions and withdrawals against protected current records, invalidate old sessions and grants, and verify tenant boundaries before serving traffic. Fail closed if reconciliation is incomplete. Record actual elapsed recovery time and data loss window.

**Open decision** — Select backup custody and destination, frequency, retention, deletion reconciliation, anti-reimport behavior and recovery objectives. Historical backups may retain deleted data until expiry. Off-site protection and recovery are unverified.

## 12. Database and hosting evaluation

**Owner-approved direction · AD07** — PostgreSQL is the database. Test Neon Free first, Supabase Free second. Vercel is conditional, Netlify Free the first alternative and Cloudflare Workers a contingency. No vendor has final approval.

**Verified technical fact** — Published planning limits below reflect the December 29–30, 2026 documentation review. They are not measured capacity or contractual clearance. Recheck before deployment.

| Candidate and source | Planning limits | Open decision or failure exposure |
|---|---|---|
| [Neon Free](https://neon.com/docs/introduction/plans) | 100 CU-hours, 1 GB storage and 5 GB public transfer per project per month for metered allowances. Restore window up to six hours subject to change volume. | Scale-to-zero latency, suspension, failed writes, region and pooled connection behavior. |
| [Supabase Free](https://supabase.com/pricing) | 500 MB database, 5 GB egress, inactivity pause after one week. [Nano](https://supabase.com/docs/guides/platform/compute-and-disk) lists 60 direct and 200 pooler connections. | Confirm Mumbai availability, pause recovery and independent exports. |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | 4 active CPU hours, 360 GB-hours memory, one million invocations. [Function limits](https://vercel.com/docs/functions/limitations) include 300 seconds for Hobby Fluid execution. | Competition eligibility, proxy classification, content processing, DPA applicability and workflow limits. |
| [Netlify Free](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | 300 credits per month with a hard cap. Deployments, traffic and function work compete for credits. | Confirm background execution, OpenNext, region, applicable data terms and service interruption at cap. |
| [Cloudflare Workers Free](https://developers.cloudflare.com/workers/platform/limits/) | 100,000 daily requests, 10 ms CPU per invocation and 50 subrequests. | Verify framework support, runtime geography, validation cost and terms. |

**Proposed recommendation** — Evaluate Prisma with reviewed SQL migrations against Drizzle or direct SQL if pooling or constraint support is inadequate. Separate migration and runtime privileges. Test real connections, transaction rollback, cold starts, concurrent pool pressure and regional latency before selection. Use provider-native sanitized logs. Avoid R2, Redis, separate worker servers and object storage unless a demonstrated requirement justifies them.

## 13. Security boundaries and failures

**Proposed recommendation** — Require negative tests alongside each boundary. Use synthetic data before any real private imports.

| Boundary and failure | Control and required test | Residual exposure |
|---|---|---|
| Account takeover, CSRF, stolen session | Rotate sessions, verify state and origin, reauthenticate sensitive actions. Test replay and logout. | Compromised GitHub identity |
| Cross-account or forged installation | Composite ownership and three grants. Test shared organization with different access. | External permission changes between checks |
| App token or worker leakage | Scoped credentials and minimal job IDs. Inspect logs and replay state with fake canaries. | Host diagnostics |
| Extension or hostile metadata | Limited grants, sender checks, size limits and safe rendering. Test oversized pages and revoked grants. | Compromised browser |
| Concurrent jobs and provider limits | Fence stale execution, replay pages and simulate rate exhaustion. | Delay or suspension |
| Evidence tampering or injected instructions | Reject foreign IDs, unsupported claims and instruction overrides. Never execute imported text. | Ambiguous meaning |
| Unauthorized or stale public access | Test anonymous reads during edit, withdrawal, deletion and concurrent publish. | Downloaded copies |
| Database loss | Restore and reconcile withdrawal and deletion fixtures before reopening. | Unverified recovery window |

**Owner-approved direction** — Hosted AI stays disabled. Manual stories must work without a key. One active Gemini key per signed-in account per browser profile, memory by default and protected explicit opt-in only. No plaintext persistence, server storage or cross-device sync. Support removal and replacement.

**Open decision** — D24 remains proposed and unapproved. The [BYOK review](../research/byok-security-research.md) conditionally prefers request-scoped backend handling. Browser-direct use is not automatically compliant. Require written Google credential and client-identity clarification, age and regional eligibility, paid and unpaid data handling, host clearance, preview of exact records and instructions, profile isolation and leakage tests across logs, errors and traces. No route is approved.

## 14. Testing approach

**Proposed recommendation** — Evaluate Vitest for domain rules, real isolated PostgreSQL integration tests, mock GitHub pagination and Playwright for web and MV3 capture. Run static checks, migrations, tests and production build in isolated CI with no production secrets in untrusted runs. Record actual outcomes in the [evidence index](../../evidence/lifecycle/README.md).

- Verify timezone transitions, 90-day coverage, PR changes, ambiguous identities, duplicate SHAs and partial imports.
- Test simultaneous refresh attempts, interrupted rotation and disconnect during refresh. Verify that stale writes fail, invalid grants pause work and synthetic tokens never reach job or workflow records or logs.
- Reject missing organization confirmation even with valid grants, and reject confirmation without each grant. Keep trailer-only co-authorship contextual.
- Close the browser immediately after selection. Verify independent completion, worker crash recovery, lease expiry, lost dispatch acknowledgments and revocation during a page.
- Exercise two accounts, personal and organization repositories, capture without optional metadata and permission withdrawal.
- Complete the no-key journey through publication. Verify version stability, both deletion choices, restoration and immediate anonymous denial after withdrawal.
- Keep R6 incomplete while hosted generation is disabled. Synthetic provider tests and pilot targets are not live results.

## 15. Cost and quota controls

**Owner-approved direction** — ₹0 recurring owner expense, no mandatory paid services, automatic overages or always-on owner computer.

**Proposed recommendation** — Model the entire 90-day import including PR commit pages, retries, authorization checks, workflow events and stored data. Add ongoing sync, private snapshots, indexes, backup traffic, deployment credits, extension distribution, CI, logging and uncached public reads. For example, 25 repositories with one metadata, commit and PR listing request each already need 75 requests before extra pages and PR commit lookups. This illustrative floor is not a forecast.

**Proposed recommendation** — Measure cold and warm behavior on synthetic data. Track provider counters, cap concurrent jobs, slow retries and reserve headroom for withdrawal and submission. Reject paid fallback. Show recoverable status where available. A suspended provider may interrupt even public reads. Rehearse the approved runnable release independently of live hosting.

## 16. Decisions still requiring review

**Open decision** — Approval leaves the following choices and verification gates open. Resolve each before the affected work. Test account isolation before importing real private repository data. Confirm hosting eligibility and complete ₹0 feasibility before deployment.

| Area | Required evidence or choice |
|---|---|
| Application and identity | Framework, ORM, session library, expiry, recovery, extension distribution and reconnect policy |
| GitHub | Rotation coordination and failure recovery, organization revalidation, identity matching, missing history and large PR handling |
| Execution | Provider, authenticated dispatch, recovery across acknowledgement gaps and retry ceilings |
| Hosting and database | Practical connection and runtime tests, regions, competition permission, commercial restrictions, DPA, data transfers, monitoring and retention |
| Privacy | Deletion races, republishing retained content, recovery journal and backup destination |
| Budget and AI | Combined zero-cost proof and separate provider gates. Keep AI disabled pending clearance. |

## 17. Conditional delivery through January 26, 2027

**Proposed recommendation** — Work backwards from submission. If capacity slips, protect the manual journey and privacy checks and bring scope changes back for review.

| Target window | Deliverable and exit condition |
|---|---|
| Dec 30 | Architecture approved by both reviewers. Implementation authorized. |
| Jan 3–5 | Target implementation start by January 3, 2027. Then verify database and executor feasibility, identity, repository access, timeline, import recovery and work notes. |
| Jan 6–12 | Intentional capture and learning dashboard. Verify isolation, missing metadata and browser-independent imports. |
| Jan 13–19 | Curated manual stories, evidence, responsive report, approval and a working public link. Verify private revisions. |
| Jan 20–25 | Verify republication, withdrawal, deletion and quota behavior. Perform one manual restoration rehearsal. Complete permitted pilot, release checks and evidence audit. |
| Jan 26 | Submit the verified release and honest evidence. Report remaining limitations. |

**Open decision** — These targets are conditional. No release, implementation, pilot result or recovery guarantee is asserted.

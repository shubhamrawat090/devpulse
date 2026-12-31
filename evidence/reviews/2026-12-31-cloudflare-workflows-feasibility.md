# DevPulse — Cloudflare Workflows feasibility and first product slice

December 31, 2026 · Baseline `13eb3d868db9211c93b74f55b7214222d92d3b5f` · Owner and technical mentor review pending

## 1. Executive summary

Cloudflare can orchestrate durable work while Neon remains the database. The critical unknown is whether a useful page fits the Free CPU budget with the actual Prisma client. Cutting page size can relieve CPU pressure but consume the daily step allowance. The next product work can proceed independently: explicitly save a resource, add a personal note and turn selected evidence into an editable private Progress Story.

**Evidence boundary.** All linked external sources were accessed December 31, 2026. Sections 3–6 and 8 distinguish documentation from interpretation. Section 7 is a hypothetical capacity model. No hosted execution, workload benchmark, account access, credential inspection, database connection or deployment occurred during this review. Prior tests are identified explicitly.

## 2. Verdict — CONDITIONAL

Keep Cloudflare under evaluation. Neither a provider selection nor a complete ₹0 operating case is justified. Browser-close completion, safe dispatch, deployment continuity, application compatibility, actual CPU and quota use, and processing terms still need evidence. The manual product slice should not wait on those results.

## 3. Official Cloudflare Workflows findings

- **Dispatch.** The [overview](https://developers.cloudflare.com/workflows/), [build guide](https://developers.cloudflare.com/workflows/build/), [first Workflow](https://developers.cloudflare.com/workflows/get-started/guide/) and [trigger reference](https://developers.cloudflare.com/workflows/build/trigger-workflows/) describe instances created via a Worker binding or API. After creation, the instance executes independently of the requesting browser. Await durable provider acceptance before telling the user that execution was accepted. A PostgreSQL insert alone does not start it.
- **Lost acknowledgment.** The [Workers API](https://developers.cloudflare.com/workflows/build/workers-api/) supports caller-specified IDs, instance lookup and status. A duplicate create with an ID still under retention raises an error. The batch array form can silently skip duplicates or unstorable entries. Prefer one creation with a stable opaque attempt ID. After an ambiguous response, look up that ID, verify its association, and retry the same ID only if needed. Never equate an arbitrary error with acceptance. Retention expiry and a crash before sending require independent reconciliation. No cross-system atomicity or exactly-once business effect is established.
- **Recovery.** [Workflow rules](https://developers.cloudflare.com/workflows/build/rules-of-workflows/) describe replay, persisted step results and deterministic names. Keep side effects inside idempotent steps. [Retry and rollback](https://developers.cloudflare.com/workflows/build/sleeping-and-retrying/) document a default retry limit of 5, initial 10-second delay, exponential backoff and 10-minute timeout per attempt. Set an explicit smaller business budget. NonRetryableError stops retries. On workflow failure, registered compensation runs in reverse step-start order, potentially including a failed step with no output. Compensation is application code. It cannot atomically undo external writes. Preserve committed coverage for retry.
- **Releases.** Replay after interruption does not prove deployment pinning. The reviewed material did not establish that an active run always finishes on its original code. Keep compatible step names and data formats, version incompatible definitions and drain prior versions. Test an upgrade and rollback during sleep and after a committed page.
- **Observation.** [Workflow observability](https://developers.cloudflare.com/workflows/observability/) and [metrics](https://developers.cloudflare.com/workflows/observability/metrics-analytics/) cover execution, errors, counts and duration. Correlate safe status codes with opaque IDs. Retain durable progress and recovery reasons in PostgreSQL.

## 4. Free-plan resource limits

Verified against [Workflow limits](https://developers.cloudflare.com/workflows/reference/limits/), [Workflow pricing](https://developers.cloudflare.com/workflows/reference/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

| Resource | Workers Free | Planning consequence |
| --- | --- | --- |
| Workflow steps | 3,000/day | Pricing excludes retries and rollback handlers from step count. Their processing and SQL still matter. |
| Workflow starts | 100,000/day shared with Workers requests | Triggering an instance counts as an invocation. Steps are not separate invocations. Budget the accepting route too. |
| Active instances | 100/account, configurable lower per workflow | Waiting and paused instances do not occupy active slots. Resumption may queue. |
| Admission | 100 creates or restarts/s, 100,000 queued | Above creation rate returns HTTP 429. Do not depend on unbounded queuing. |
| Steps per instance | 1,024 | step.sleep excluded from this maximum. Sleep, sleep-until and event waits have a five-year limit. |
| CPU and time | 10 ms active CPU per step, unlimited platform wall time per step | Pricing also describes 10 ms per invocation. Verify runtime accounting across replay. The configured attempt timeout still applies. |
| Other bounds | 50 subrequests/request, 10,000 retries/step ceiling | Count actual calls. A technical ceiling is not a sensible retry policy. |
| Data | 1 MiB event payload, 1 MiB non-stream step result, 100 MB persisted per instance | Streamed result bytes also consume state. Return small acknowledgments. |
| Storage | 1 GB-month, three-day completed state retention on Free | Daily peaks averaged over 30 days include running, sleeping, errored and finished instances. Shorter retention is possible. |

**Exhaustion.** CPU overrun throws and can appear as exceededCpu. The shared daily Workers request limit resets at midnight UTC and can produce error 1027. A Free instance trying to persist at the storage cap errors. The [Workflows changelog](https://developers.cloudflare.com/changelog/product/workflows/) says Free users are not billed for excess step or storage use. The precise fate of an in-flight step at the daily boundary was not established. Treat 3,000 as a planning ceiling, stop admissions early, expose waiting status and verify recovery without upgrading. Do not assume automatic continuation, overflow capacity or paid fallback.

## 5. Is 10 ms a blocker?

**Material risk, unmeasured.** Waiting on HTTP or database I/O does not consume active CPU under the [pricing definition](https://developers.cloudflare.com/workflows/reference/pricing/). Parsing JSON, validating nested objects, mapping identities, normalizing dates, deduplicating, building SQL, driver serialization, ORM initialization and replay do consume worker processing. SQL execution occurs at the database. Unlimited elapsed time cannot buy extra CPU.

**Illustrative engineering budget, not a performance result.** Target a 6 ms average page attempt: 2 ms to decode, 2 ms to validate and map, 2 ms for driver and orchestration. Assume 3 ms for each control step. These are allocations for a future experiment, not predictions of Prisma cost. Even a 6 ms average can hide individual failures above 10 ms. Test cold setup and large nested records separately. If a minimal safe page cannot fit with margin, or splitting it exceeds quota, reject Free for that workload. Never skip authorization or validation to save CPU.

## 6. Hyperdrive and Neon compatibility

**Documented path.** [Hyperdrive](https://developers.cloudflare.com/hyperdrive/) is a pooling layer. [Cloudflare's Neon instructions](https://developers.cloudflare.com/workers/databases/third-party-integrations/neon/) allow an existing database with a dedicated role and pooling disabled on the Neon origin URL. Keep the Singapore Neon database. Use a least-privilege direct origin behind Hyperdrive, avoiding a second PgBouncer layer. Keep administration and migrations on the existing direct path. [Connection lifecycle](https://developers.cloudflare.com/hyperdrive/concepts/connection-lifecycle/) describes local setup and reused origin connections. Remote query round trips to Singapore remain.

**Version qualification.** Neon guidance requires pg ≥8.16.3. The project pins pg 8.23.1, Prisma and @prisma/adapter-pg 7.10.1. [Prisma 7 Workers guidance](https://www.prisma.io/docs/orm/v7/prisma-client/deployment/edge/deploy-to-cloudflare) covers node-postgres and the adapter. The [current Hyperdrive ORM example](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/prisma-orm/) uses a Prisma 8 contract. It does not validate this project's prisma-client-js generation or bundle. Test nodejs_compat, runtime binding URL handling, request-scoped client lifecycle, bundling, CPU, TLS and transactions with the pinned stack. Existing environment-based client construction would need a reviewed binding adapter. No upgrade or configuration change is proposed here.

- [TLS](https://developers.cloudflare.com/hyperdrive/configuration/tls-ssl-certificates-for-hyperdrive/) is required by default on the origin leg. Prefer verify-full for hostname checks. Validate binding-to-origin behavior and credential rotation separately. Hyperdrive would require entrusting Cloudflare with dedicated database access.
- [Pooling](https://developers.cloudflare.com/hyperdrive/concepts/connection-pooling/) is transaction-scoped. Do not assume session state carries across commits. Keep one short transaction for guarded effects and cursor changes, never across network fetches. [Limits](https://developers.cloudflare.com/hyperdrive/platform/limits/) include 10 configurations/account, approximately 20 origin connections per Free configuration, 15 s initial and 10 min idle timeouts, 60 s maximum statement duration and 50 MB maximum cached response. Pool counts are approximate. Test Neon suspension and connection pressure.
- [Caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/) defaults to enabled for eligible reads, with 60 s freshness and 15 s stale revalidation. Writes do not invalidate prior reads. Disable caching for authorization, leases, checkpoints, user status and private evidence. Never make a fencing decision from cached state.
- [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/) includes **100,000 statements/day** on Free. Reads, mutations, schema statements and cache hits count. Budget transaction control, driver initialization and retries conservatively and reconcile with counters. Further operations fail after exhaustion until 00:00 UTC reset. Neon still meters compute, storage and outbound traffic independently.

## 7. Workload calculation — assumptions only

Model one 90-day import for three selected repositories, two activity streams per repository and four pages per stream, averaging 25 synthetic items per page. Assume 20 initial imports/day. Later syncs occur only on explicit request. No scheduled ingestion. Pagination, PR-associated commits and throttling can increase actual work.

| Metric | Arithmetic | Estimate |
| --- | --- | --- |
| Chunks and items | 3 × 2 × 4 pages, each 25 items | 24 pages, 600 items/import |
| Workflow steps | 1 admission + 24 pages + 1 finalization | 26/import, 520/day (17.3%) |
| Invocations | 20 creations + 20 accepting Worker calls if hosted there | 20 workflow executions, 40 shared requests/day before unrelated traffic |
| Retry reserve | 10% extra page attempts × 480 daily pages | 48 retries, 528 total page attempts, 568 attempts including controls |
| Hypothetical CPU | (528 × 6 + 40 × 3) / 568 | 5.79 ms average per attempt, 3,288 ms/day. No measured distribution. |
| Database | 8 statements/page attempt including transaction boundaries, 6 combined control statements/import | 528 × 8 + 20 × 6 = 4,344/day (4.34%). Excludes unrelated app traffic. |
| Persisted state | Assume 2 KiB per successful step including overhead | 52 KiB/import, 1,040 KiB/day, about 3.05 MiB for three completed daily cohorts. Add active runs, errors, retries and peak overlap. |
| Concurrency | Admit at most four active imports, one per connection, one serial page per import | 4 active slots, up to 16 waiting in a simultaneous 20-job burst. Validate pool contention. |

**Sensitivity.** At 26 steps each, 115 complete imports fit 3,000 steps before reserves. A five-way split gives 122 steps/import and 2,440/day. A ten-way split gives 242 and 4,840/day, exceeding Free. Separate child workflows, extra dispatches, pagination skew and non-batched writes raise consumption. One additional statement per item per attempt adds 13,200 statements/day at baseline.

**Neon cross-check.** At an assumed 30 KiB returned per page attempt, 528 × 30 × 30 KiB ≈ 464 MiB/month. At 1 KiB of new stored data per unique item, 20 × 600 × 30 ≈ 352 MiB/month before indexes. At 0.25 CU and six aggregate active hours/day including wake tails, 30 days use 45 CU-hours. These exclude existing data, exports and other workloads. Compare [Neon limits](https://neon.com/docs/introduction/plans) and [Milestone 2A](2026-12-31-neon-feasibility.md): 100 CU-hours, 5 GB monthly public transfer and 1 GB PostgreSQL storage per project. Accumulating data can reach the storage cap even when one month fits. The model does not establish complete ₹0 operation.

## 8. Security, privacy and data handling

**Documented conditions.**

- The [self-serve agreement](https://www.cloudflare.com/terms/) allows termination of Free services at Cloudflare's discretion, limits liability, prohibits credit-card collection on Free properties and restricts VPN or similar proxy services. Benchmark disclosure entails reproducibility and reciprocal benchmarking conditions. [Developer Platform terms](https://www.cloudflare.com/service-specific-terms-developer-platform/) permit resource restrictions and place content and end-user obligations on the customer. No Vercel-style non-commercial-only restriction was identified in the reviewed text. This does not clear competition or commercial use.
- The [privacy policy](https://www.cloudflare.com/privacypolicy/) describes cross-border processing and purpose- and law-dependent retention. The [DPA](https://www.cloudflare.com/cloudflare-customer-dpa/) addresses processing on customer instructions, safeguards, applicable transfer mechanisms including EU SCCs and UK provisions, and return or deletion at customer choice after service completion or termination subject to law. Confirm scope for the actual account, India-based users and relevant jurisdictions. A three-day workflow window does not promise immediate deletion of every copy.
- The [subprocessor directory](https://www.cloudflare.com/gdpr/subprocessors/) and [services list](https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/) identify Google and Oracle for Developer Platform activities across multiple countries, including India for Google and Singapore for Oracle. This does not establish which parties handle each workflow. [Trust Hub](https://www.cloudflare.com/trust-hub/) describes ISO 27001/27701 and SOC 2 Type II controls. Verify product coverage rather than implying DevPulse certification.
- [Workflow data location](https://developers.cloudflare.com/workflows/reference/data-location/) lists EU, US and FedRAMP jurisdictions for instance processing and storage. Singapore and India are not listed options. Settings sit outside the jurisdiction and management can occur elsewhere. Do not infer execution locality from the Neon region or assume a specific Free entitlement.
- [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) may store logs globally absent a configured metadata boundary. [Observability pricing](https://developers.cloudflare.com/observability/pricing/) gives Free 0.5 GB/day shared ingestion and seven-day retention. Ingestion stops at the cap until UTC reset. Provider logs cannot be the job history.

**Assessment.** Suitable to consider for a separately authorized synthetic trial with isolated least-privilege access. Before private metadata, review competition rules, sponsorship, commercial plans, transfers, retention, subprocessor roles, service configuration and organization permissions. Limit workflow input to an opaque job ID. Avoid identifiers, URLs, repository text, credentials and raw exceptions in results, names, logs and traces. Inspect automatic telemetry and ensure source deletion and disconnect cannot be undone by replay. This is an engineering assessment, not legal advice.

## 9. Three-provider comparison

Vercel and Netlify entries summarize [Milestone 2B §§4–9 and 15–16](2026-12-31-background-execution-feasibility.md), reviewed December 31, 2026. Its source links and workload remain the basis for those columns. Cloudflare entries use §§3–8 here. These are documented capabilities and proposed controls. No hosted browser-close test has passed for any candidate.

| Dimension | Vercel Workflows + Queues | Netlify Background Functions | Cloudflare Workflows + Hyperdrive |
| --- | --- | --- | --- |
| Browser closure | Server execution after enqueue | Async after HTTP 202 | Independent instance after creation |
| Durability | Event replay and saved steps | Fresh invocation, rebuild from database | Persisted steps, replay and waits |
| Checkpoints | PostgreSQL cursor | PostgreSQL cursor | PostgreSQL cursor, bypass cache |
| Retry | 3 default step retries plus queue layer | Returned errors retry after 1 then 2 minutes | Default retry limit 5 with exponential delay |
| Delivery | At-least-once queue, Beta, default 24 h TTL | No complete crash/redelivery guarantee established | Retained instance ID guards creation, no atomic database handoff |
| Duplicate prevention | Queue keys plus fenced transaction | Application deduplication plus fence | Stable ID plus fenced transaction beyond retention |
| CPU and elapsed time | 4 active CPU h/month, Hobby Fluid step ≤300 s, no overall run ceiling | 15 min per invocation, GB-hour metering, no separate CPU ceiling established in 2B | 10 ms CPU/step, no platform wall ceiling, configured attempt timeout |
| Concurrency | Raw queue consumer caps, check workflow exposure | Application admission required, account cap unverified | 100 active/account plus lower workflow caps |
| Database | Existing pg/Prisma route to Neon | Same, test Ohio–Singapore latency | Hyperdrive direct origin, pinned client bundle untested |
| Deployment continuity | Origin deployment pinning by default, guard deletion | Handoff across releases unverified | Replay supported, version continuity unverified |
| Privacy | Encrypted payloads, readable metadata, content terms and opt-out | Ohio default, verify processing and logs | Jurisdiction options limited, global logs possible, cache off |
| Free allowances | 50k events, 1 GB written, 1M queue operations/month plus Functions | 300 shared credits/month | 3k steps, 100k shared requests and 100k SQL statements/day, 1 GB-month |
| Exhaustion | Feature restrictions, generally wait 30 days | Team sites pause | CPU, request, state or SQL errors. Verify step overflow. |
| Operational effort | Native orchestration, multiple meters | Implement durable continuation and reconciliation | Native orchestration, CPU tuning and binding validation |
| ₹0 assessment | Conditional on personal/non-commercial eligibility and quotas | 2B example 159.17/300 credits, discretionary Free | Model fits baseline only, CPU and split sensitivity unresolved |

Do not rank the 2B monthly example against §7 as though they used identical traffic. Re-run one common fixture and count all shared web, build, job, storage, database, transfer and backup usage before comparing total cost.

## 10. Architecture recommendation

Preserve [AD02, AD07 and D22](../../docs/decision-log.md). Trigger the 90-day import after authorized installation and explicit repository selection. Later updates require **Sync now**. No scheduled ingestion, webhook ingestion or owner-operated server.

1. Commit selection, stable request key, account-scoped job and dispatch intent together. Hand an opaque identifier to a trusted executor. Persist the acknowledgment. Prove a durable event-driven recovery path for a crash between commit and send. User polling may observe progress but must never be required to resume.
2. Load credentials only inside trusted execution under AD08. Verify individual access, installation permissions, selected scope and connection generation before work. Pause on unverifiable access. Claim one job per connection with database time, a lease and increasing fence.
3. Fetch a bounded page outside the transaction. In one short transaction check ownership, fence, generation, expiry and prior cursor, deduplicate source identities, persist effects and advance coverage together. Preserve separate repository and activity positions. Keep provider results minimal. Retry only safe operations within capped budgets.
4. PostgreSQL remains authoritative for progress, reasons, partial coverage, cancellation and manual retry even after provider history expires. A replacement attempt resumes the same job. The [2B experiment](2026-12-31-background-execution-feasibility.md) verified synthetic database recovery, not automatic managed dispatch. No provider selection is needed for the next slice.

## 11. First product implementation milestone proposal

**Outcome for review: save one learning source and one personal work note, then write and revise a private, evidence-linked Progress Story.** This advances [PRD R3–R5, R7, R9 and R10](../../docs/PRD.md) under the [approved architecture](../../docs/architecture/architecture.md). It does not claim full extension delivery, story approval, visual reporting or publication. No AI, GitHub activity ingestion, public route, sharing link or background dependency.

### Smallest useful path

An author explicitly previews and saves a documentation page with an optional note. A separate dated work note can stand alone. The author selects a period, chooses either or both sources, writes a claim, inspects its provenance, saves a private draft and revises it. Reopening shows the latest revision. Earlier text and evidence remain identifiable. A later save cannot silently alter a story.

### Proposed Prisma boundaries for the first slice

| Model group | Relationships and constraints |
| --- | --- |
| Account | Owns sources and stories. Store configurable timezone. Bind to stable GitHub identity when authentication is available. |
| Source, LearningResource, WorkNote | Source has owner, kind and UTC timestamps. Enforce one matching typed detail. Resource stores URL, derived site, type, optional title/video metadata, optional selection and personal annotation, category and status. WorkNote stores dated self-reported text independently of a resource. |
| LearningStatusChange | Append dated transitions per resource. Keep original save time distinct. A resource defaults to Saved. |
| Story, StoryRevision, StorySection | Story has an owner and current revision pointer. Unique revision number per story. Keep period, timezone and ordered section content revision-specific. Use the existing template section keys. |
| RevisionSource, Claim, EvidenceLink | Snapshot minimal explicitly selected source context once per revision. Claims belong to revision sections. Link a claim only to snapshots in its own tenant and revision. Enforce unique links and reverse dependency lookup for AD06 deletion. |

Use composite owner-scoped foreign keys and unique constraints across joins, including the current revision pointer. Resolve the actor from a trusted server session, never from submitted account IDs. Scope reads, writes, lists, search, source selection and revision history at the database boundary. Recheck ownership within the write transaction. Fail closed on anonymous access and avoid resource-existence leaks. No shared caching of private content.

### API, interface and validation

- **Learning and notes.** Thin App Router handlers call framework-independent capture, status and note services. Accept explicit saves with an account-scoped idempotency key. Repeating a request cannot create two records. A reused key with different content conflicts. Show a preview, Save action, private learning list with status controls and a short note editor. No automatic browsing capture, remote page fetch or transcript extraction.
- **Capture contract.** Validate HTTP(S) URLs, reject embedded credentials and unsafe schemes, show sensitive parameters for review and never log raw URLs. Derive the site. Accept missing optional metadata, including YouTube ID, channel and thumbnail. Allow learning material, technical reference or project inspiration and Saved, In Progress or Studied. Studied is self-reported. A save is never proof of completion. Bound text and payload lengths, escape rendering and reject blank work notes.
- **Period and evidence.** A private source picker filters by the six D07 ranges. Suggest browser timezone and allow changes. Store UTC instants. Use local calendar boundaries for Today, Yesterday, Monday-based This Week and inclusive Custom Range. Keep Last 24 Hours and Last 7 Days rolling. Validate ranges and source eligibility. Distinguish captured, self-reported and unsupported assertions. Reject unselected, deleted, unrelated or cross-account evidence IDs.
- **Stories.** Private list, editor and revision detail use create-draft, read-revision and save-revision operations. Show ordered claims, edit/reject controls and a source inspector. A save supplies the expected base revision. Atomically append the revision, sections, claims, snapshots and links and update the pointer only if the base still matches. Return a conflict on stale edits and preserve unsaved text. No mutation of earlier revisions. Apply deletion policy before exposing historical evidence.

### Implementation order after mentor review

1. **Can start locally without provider selection.** Define a trusted actor interface, UTC period tests, capture validation, provenance labels and idempotency semantics. Use two synthetic actors in tests only. No shipped authentication bypass.
2. **Prove storage isolation.** Review the minimal model relationships and migration, then exercise owned repositories against disposable PostgreSQL. Build explicit save, status changes and independent notes with rollback tests.
3. **Deliver the private loop.** Connect the source picker, manual editor, claim links and revision compare-and-swap. A local test fixture may exercise the same capture service before extension integration. It does not satisfy R4 by itself.
4. **Gate real access.** D08 already fixes GitHub-only sign-in separately from repository access. Resolve session library, expiry, recovery and revocation. Require authenticated sessions, secure cookies, origin and CSRF checks. Before real extension capture, bind a short-lived capture-only grant to the same account, validate extension messages and require explicit preview and Save. Test logout, account switching and grant expiry. No public pilot before isolation passes.

### Acceptance and tests

- Save without title or video metadata, retry once and see one Saved resource. Explicit status changes preserve dates. Save a standalone note and verify its self-reported label. No implicit learning claim.
- Select both sources, write and edit a claim, inspect its links, reject another claim and reopen. Verify the prior revision, unchanged source snapshots after later saves and absence of publication. Concurrent edits cannot overwrite each other. Inject a failed link write and verify full rollback.
- Test UTC boundaries, DST, malicious URLs, oversized input, escaped markup, log redaction, duplicate requests, CSRF, expired sessions and forged tenant/revision IDs. Two-account integration tests must deny foreign reads, writes and indirect evidence links. Anonymous access reveals no private content.
- Run the repository's unit, type, lint, build and disposable database checks for the future implementation. These are proposed checks, not results of this research.

## 12. Outstanding owner decisions

Confirm the manual slice and authentication prerequisites, competition and future commercial use terms, transfer and deletion requirements, privacy review, acceptable CPU margin, workload envelope and quota reserve. Keep the PR timestamp rule, dispatch-gap recovery, off-site recovery and hosting gates open. No change to D01–D23, AD01–AD08 or D24's unapproved status.

## 13. Exact tests before hosted provider approval

1. Obtain separate authorization for a synthetic Free trial after terms and billing checks. Agree a CPU safety margin and completion criteria before measurement. No paid fallback. Record versions, region observations and counter baselines.
2. Bundle the pinned Prisma client and pg adapter in Workers with a disposable synthetic database role. Verify origin TLS and hostname checks, transaction rollback, read-after-write with cache disabled, concurrent claims, cold Neon wake, timeout and pool release. Compare a minimal pg control to isolate adapter overhead.
3. Exercise fixed synthetic pages of 5, 10, 25 and 50 items, including nested, malformed and maximum permitted records. Run bounded cold and warm repetitions. Record CPU separately from wall latency, replay, parse/map, driver costs, memory, subrequests, statements, steps and bytes. Inspect maxima and failures, not just means. Reject a size that exceeds the limit or agreed margin.
4. Close the initiating browser immediately after acknowledgment and shut down the initiating machine. Verify independent completion and visible database progress. Interrupt before send, after send before acknowledgment and after commit before step completion. Verify autonomous recovery, stable IDs, stale-writer rejection and zero duplicate effects.
5. Exercise throttling, permanent failure, exhausted attempts, cancellation, simulated access loss and manual recovery. Redeploy and roll back during sleep and page execution. Reconcile expired provider IDs and verify prior checkpoints still work after history expiry.
6. Safely simulate quota errors, queue saturation and logging loss without consuming shared limits. Inspect payloads, logs, caches and deletion behavior. Reconcile a common workload across providers with actual hosting, database, transfer and encrypted backup costs. Require owner and mentor review before selection.

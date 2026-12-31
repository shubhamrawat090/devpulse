# DevPulse Milestone 2B — Background execution feasibility

December 31, 2026 · Baseline `3ecde2b8dc2a2c2cdf316f552ccb5494943e08a9` · Owner and technical mentor review pending

## 1. Executive summary

The database retained progress across worker exits, rolled back a partially attempted chunk and rejected a stale writer. All six synthetic tests passed. The largest remaining reliability risk is losing the signal to start or continue work after committing a job. No hosted execution was exercised.

## 2. Verdict — CONDITIONAL

Proceed to a separately authorized provider trial only after eligibility and data-handling review. Neither provider is selected. No production reliability or ₹0 claim follows from these tests.

## 3. Workload under AD02 and D22

[Architecture §6](../../docs/architecture/architecture.md) and the [decision log](../../docs/decision-log.md) require a 90-day initial import after verified installation, authorization and repository selection. A user may close the browser immediately after acceptance. Only **Sync now** initiates subsequent updates. No scheduler or webhook ingestion. The initial PR timestamp rule remains open.

Use bounded pages per repository and activity type. Show durable progress, partial coverage, recoverable errors and explicit retry. Separate a new sync from retrying an existing one. AD03 attribution is outside this experiment. No real activity, accounts or contribution claims were used. AD07 rules out an always-on owner computer and paid fallback.

## 4. Vercel documentation findings

**Source convention.** All external links throughout this report were accessed **December 31, 2026**. The comparison and model use the cited facts in sections 4–8, 15 and 16. Numerical workloads are assumptions.

- [Workflows](https://vercel.com/docs/workflows) records events and step results for replay after interruption. [Starting a workflow](https://workflow-sdk.dev/docs/foundations/starting-workflows) with start() enqueues it and returns a run handle before completion. Persist that reference, then observe status. [Sleep](https://workflow-sdk.dev/docs/api-reference/workflow/sleep) releases compute while waiting.
- [SDK retries](https://workflow-sdk.dev/docs/foundations/errors-and-retries) default to three retries after the initial step attempt. Set maxRetries explicitly. RetryableError can specify retryAfter. FatalError bypasses retries. Handle failures around the step boundary. A replay can repeat an external effect committed before the step result was recorded.
- [Limits and pricing](https://vercel.com/docs/workflows/pricing) list no overall run or sleep ceiling, a 240-second replay limit, 25,000 events per default Node run, 200 event creations per run per second, 50 MB payload and 2 GB total entity storage per run. [Hobby Fluid Functions](https://vercel.com/docs/functions/limitations) cap an individual step at 300 seconds. Bound chunks well below this.
- [Placement and versioning](https://vercel.com/docs/workflows) keep in-flight runs on their originating deployment by default. SDK 4.x runs stay in iad1. From 5.0.0-beta.33, the initiating function region normally determines placement, with an explicit region option. Evaluate Singapore proximity before relying on that version or placement. The dashboard traces steps, sleeps and errors. Use database status for user recovery.

## 5. Vercel Workflows and Queues assessment

[Queues](https://vercel.com/docs/queues) remains Beta across plans and underlies Workflows. [Queue concepts](https://vercel.com/docs/queues/concepts) describe at-least-once delivery, acknowledgment, duplicate sends suppressed by idempotency key during retention and retry on timeout or crash. A raw push consumer can cap concurrency and maxDeliveries. The default delivery count is unlimited within TTL. Do not assume every raw trigger control is exposed by Workflows.

[Queue limits](https://vercel.com/docs/queues/pricing) give a 24-hour default TTL, configurable from 60 seconds to seven days. Delays cannot exceed TTL. Configured retry delay applies for the first 32 attempts, then forced backoff. HTTP visibility defaults to 60 seconds, SDK polling leases to five minutes. These limits govern messages, separately from durable workflow sleep and step retry counts. Enforce a business attempt budget across redelivery and manual recovery.

[Push delivery](https://vercel.com/docs/queues/concepts) normally targets the publishing deployment even after promotion or rollback. Deleting that deployment stops its consumers and can strand pending messages until expiry. Drain before removal, keep schema changes backward compatible and test lost acknowledgments. Trace failures in Workflows, reconcile by job ID and resume a terminal run's unfinished work via a new authenticated dispatch after explicit retry. Never depend on historical payloads for recovery.

## 6. Vercel Hobby eligibility and pricing restrictions

[Terms §§3–4](https://vercel.com/legal/terms) limit Hobby to personal or non-commercial use and allow discretionary removal. Competition entry alone settles neither qualification nor disqualification. The owner should document entrants, sponsors, compensation, potential prizes, organization involvement, pilot users, revenue and post-competition use. Obtain written confirmation covering that exact use, server-side API processing and any proxy classification before relying on Hobby. Review content rights and processing terms separately. No legal clearance is inferred.

[Hobby](https://vercel.com/docs/plans/hobby) includes 4 active CPU hours, 360 GB-hours provisioned memory, one million invocations, 100 GB fast transfer and 10 GB fast origin transfer. Exceeding a limit generally requires waiting 30 days for the feature. Exact in-flight behavior needs testing.

[Workflow billing](https://vercel.com/docs/workflows/pricing) includes 50,000 monthly events and 1 GB written. A first-attempt successful step generates three events. Retry transitions add events. Workflow Data Retained is unavailable as a Hobby billing resource, yet finished data still has a retention window (§15). [Queues billing](https://vercel.com/docs/queues/pricing) separately includes one million operations, metered per 4 KiB unit, minimum one per call. Keyed sends and concurrency-limited push notifications double their respective operation units. Count receive, delete and visibility changes where used. Functions are separately metered.

## 7. Netlify documentation findings

[Background Functions](https://docs.netlify.com/build/functions/background-functions/) are available on credit-based Free. HTTP 202 acknowledges asynchronous invocation. Code runs independently for up to 15 minutes. A returned error triggers a retry after one minute and another two minutes after a second failure. These are the two documented retries. The page does not establish uniform delivery, crash, timeout, ordering, deployment handover or exact maximum across duplicate submissions.

Treat each retry as a fresh handler entry. Read PostgreSQL progress before doing work. A crash before commit leaves the old cursor. A crash after commit requires idempotent replay or continuation. Return success only after durable completion or verified handoff. [Configuration](https://docs.netlify.com/build/functions/configuration/) limits background payloads to 256 KB. New sites default to Ohio (cmh), with custom regional placement documented for Pro and Enterprise. Test cross-region round trips to Singapore and review processing locations. [Function logs](https://docs.netlify.com/build/functions/logs/) retain at least 24 hours of activity across deploys. Provider diagnostics cannot substitute for user-visible job state.

## 8. Netlify Free credit model and estimate

[Function billing](https://docs.netlify.com/build/functions/usage-and-billing/) defaults to 1 GB. [Credit rates](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/), [Free plan](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [pricing](https://www.netlify.com/pricing/) give 300 credits/month with a hard cap and no auto-recharge. Functions consume 10 credits/GB-hour. Do not use the separate Netlify Server rate. Exhaustion pauses all team web projects until reset under the no-upgrade constraint.

**Illustrative month.** 100 imports × 10 chunks × 3 seconds plus 10% extra chunk attempts = 3,300 seconds. Assume one invocation per attempt and include all HTTP calls in the request allowance below.

| Component | Assumption | Credits |
| --- | --- | ---: |
| Background compute | 1 GB × 3,300 / 3,600 hours × 10 | 9.17 |
| Other app compute | 1 GB-hour × 10 | 10 |
| Production deploys | 4 × 15 | 60 |
| Web bandwidth | 3 GB × 20 | 60 |
| Web requests | 100,000 × 2 per 10,000 | 20 |
| Total | Rounded after summing | 159.17 |

About 140.83 credits remain before other team use. Ten additional deploys would exceed the cap. At 15 minutes per attempt, 1,100 invocations alone would cost 2,750 credits. Confirm metering and retries with actual counters. External Neon usage is separate.

## 9. Candidate comparison

| Dimension | Vercel Workflows + Queues | Netlify Background Functions |
| --- | --- | --- |
| Browser closure | Enqueued run proceeds server-side | Async invocation proceeds after 202 |
| Durability | Recorded steps and deployment pinning | No documented resumable process or deployment handoff |
| Persistent state | Provider run history plus PostgreSQL | PostgreSQL owns business recovery |
| Checkpoints | Reload committed cursor in each step | Reload cursor at every handler entry |
| Retry | Step retries plus separate queue delivery | Two documented retries on returned errors |
| Delivery | At least once at queue layer | No equivalent guarantee established |
| Idempotency | Keyed sends plus transactional deduplication | Application deduplication on every call |
| Duration | 300 s Hobby Fluid step, no overall time ceiling | 900 s per invocation, explicit continuation |
| Backpressure | Consumer caps where available plus database leases | Database admission and bounded fan-out required |
| Failure visibility | Run timeline plus durable job UI and retry | Function logs plus durable job UI and retry |
| Free allowance | 50k events, 1 GB written, separate queue and function quotas | 300 shared credits |
| Exhaustion | Feature restrictions, test outstanding runs | Team sites can pause |
| Privacy | Encrypted payloads, readable metadata and separate logs | Ohio default, logs and processing terms require review |
| Eligibility | Personal or non-commercial confirmation open | Free terms and specific usage review open |
| Operational complexity | Less orchestration code, more provider coupling | More handoff, retry and reconciliation logic |

## 10. Proposed PostgreSQL-backed execution design

**Engineering proposal only.**

1. Atomically persist selection, a stable opaque job ID, unique request key, connection generation, upper boundary and dispatch intent. Use authenticated server-side dispatch. Record provider acceptance before reporting acceptance to the user. Track uncertain sends separately. A row cannot wake a worker. Prove provider-backed redelivery or a durable event-driven relay for the commit-to-send gap. Reconcile duplicate acknowledgments by ID.
2. Enforce one active job per account connection. Claim conditionally with database time, a lease and increasing fencing value. Recheck installation, individual repository access and selected scope. Load short-lived credentials only inside trusted execution under AD08. Fetch bounded pages outside transactions with time and rate budgets.
3. Within a short transaction verify generation, fence, expiry and expected cursor. Upsert by tenant and stable source identity, record coverage, advance the cursor and persist any continuation intent together. Reject stale owners. Acknowledge after commit. Track separate repository and activity cursors. Advance overall success only when all required units finish.
4. Treat timeouts, throttling and temporary service failures as retryable with jitter, provider delay and rate guidance. Propose three total business claims per retry cycle for evaluation. Count attempts durably across provider retries. Pause for reconnect on uncertain authorization, fail permanent errors immediately and surface exhausted jobs for manual recovery. Use delayed redelivery to reclaim expired leases without an open browser.
5. Expose queued, running, waiting, partial, paused, failed, cancelled and complete states with safe reasons. An authorized retry resumes the same job under a new fence. Polling only observes progress. A dedicated worker service is unnecessary if managed dispatch and recovery pass. Otherwise evaluate a managed event-driven relay separately within ₹0. No always-on machine or scheduled ingestion.

## 11. Synthetic reliability-test methodology

**Executed December 31, 2026.** External Node script using installed pg, dotenv and the repository URL selector. Preflight matched the owner-supplied endpoint pair privately, including region, database, role, route and TLS. The endpoint mapping to the named feasibility project came from the owner. Direct inspection found only the public application namespace, expected tables and primary indexes, marker ID 1 and the completed Foundation migration. The test namespace was absent.

Direct setup created only m2b_feasibility with jobs (unique key, state, epoch, lease expiry and position checkpoint) and ledger (unique job and chunk). Two independent pooled clients and separate child processes exercised four synthetic chunks per successful job. Each checkpoint update was conditional and committed with its ledger effect. The ledger mask sums one bit per chunk, so 15 means chunks 1–4. Timings include setup of individual jobs, assertions, subprocess costs and intentional waits within each scenario. No production latency threshold was applied.

## 12. Individual results

| Scenario | Executed assertion | Claims | Final position / mask | Elapsed ms | Result |
| --- | --- | ---: | --- | ---: | --- |
| A • checkpoint | First child committed two chunks, yielded and exited. New process observed position 2 and completed. | 2 | 4 / 15 | 3,650 | PASS |
| B • transient | Injected an exception inside chunk 2 after both mutations. Transaction rolled back. Retry found position 1 and finished. | 2 | 4 / 15 | 1,921 | PASS |
| C • duplicate | Second insert affected zero rows. Completed job refused another claim. | 1 | 4 / 15 | 1,635 | PASS |
| D • contention | Two pooled sessions launched simultaneous conditional claims. Exactly one acquired the lease and processed the job. | 1 | 4 / 15 | 1,669 | PASS |
| E • permanent | Deterministic permanent branch set terminal failed on the first claim. A further claim was refused. | 1 | 0 / 0 | 401 | PASS |
| F • stale worker | Child exited after one chunk without release. After a 2.2 s wait on a 2 s lease, a new owner reclaimed position 1. Epoch 1 could not advance. | 2 | 4 / 15 | 5,028 | PASS |

**Cleanup verified.** Harness exited 0. Namespace and relation IDs and ownership matched the test inventory before removal. Direct cleanup used restrictive drops of the two qualified tables and then the empty schema in a transaction, without cascade. Post-check matched the initial namespaces, relation IDs, index definitions, public columns, Foundation and migration rows, and public routine/trigger counts. No test schema remained. No application DDL or writes.

## 13. Scope of proof

Six scenarios passed once on real Neon PostgreSQL. A used cooperative release, F abandoned the lease, and D used independent sessions in one process. The synthetic exception tested rollback, not an actual network outage. E tested a terminal decision, not exhaustion of repeated transient failures. A database ledger tests transactional effects only. It cannot make arbitrary remote operations exactly once. No production worker, private data, authentication, contribution attribution, sustained load or distributed deployment was tested.

## 14. Browser-independent execution — NOT TESTED

No hosted worker or managed dispatch ran. Neon hosted the database only. No provider account, deployment, integration or billing change was made. The harness started replacement processes explicitly. It cannot establish automatic wake-up, delivery after browser closure, queue survival across releases or recovery from a lost continuation.

## 15. Privacy, security and retention

- [Vercel retention](https://vercel.com/docs/workflows/retention) and the [requested retention reference](https://changelog.vercel.com/docs/workflows/retention) distinguish end-to-end encrypted payloads from unencrypted metadata such as names, IDs, attributes, hook tokens and error codes. Active runs retain data without time limit. Hobby finished payloads are normally accessible for one day, with deletion of all copies by day 66. Metadata has a one-day Hobby lookback and can persist up to one year. [Authorized viewers](https://vercel.com/docs/workflows) can see decrypted data. [Runtime logs](https://vercel.com/docs/logs/runtime) have a one-hour Hobby window.
- Run storage stays in the pinned region, but observability metadata may leave it. [Queues](https://vercel.com/docs/queues/concepts) can temporarily use a neighboring region during outages. [Hobby content terms](https://vercel.com/legal/terms) allow model training and third-party sharing with a team opt-out. Verify the opt-out, end-user content scope, processing agreement, log handling and transfers before any real pilot.
- [Netlify self-serve agreement §§5–6](https://www.netlify.com/pdf/self-serve-subscription-agreement.pdf) makes Free discretionary without a service commitment, incorporates a DPA for data processed on the customer's behalf and requires express opt-in for model training on customer content. Review service data separately. Confirm the applicable account terms, competition use, log storage locations, subprocessor transfers and deletion timelines. Ohio execution does not establish exclusive US storage. No legal guarantee.
- **Proposed safeguards.** Pass only an opaque synthetic job reference. Keep credentials, GitHub tokens of every kind, identifiers of private repositories, page contents and personal notes out of payloads, metadata, traces and logs. Authorize every status lookup and retry. Revoke leases on disconnect, reconcile deletion before restoring work and retain minimal diagnostic categories. Stop abandoned workflows rather than leaving private state active.

## 16. Cost and quota assessment

**Estimates, not billing observations.** Use the same 100 imports and 1,100 chunk attempts as §8, with small control messages. Budget 3 GB user traffic and 100,000 web requests inclusive of background endpoints. The two platform cases are alternatives. No paid fallback.

| Resource | Illustrative calculation | Interpretation |
| --- | --- | --- |
| Vercel events | 1,000 successful steps × 3 + 100 extra attempts × 3 assumed transitions + 100 runs × 10 overhead = 4,300 | 8.6% of 50,000. Trace actual retry and orchestration events. |
| Workflow writes | 4,300 × 2 KB assumed = 8.6 MB | Below 1 GB if payloads stay small |
| Queue | Assume two messages per attempt, each ≤4 KiB, six units each including possible multipliers = 13,200 units | Below one million. Visibility extensions and replay may increase this. |
| Functions | Assume 2,200 worker/orchestrator calls × 3 s × 2 GB = 3.67 GB-hours and 0.1 CPU s each = 0.061 CPU hours | With 10,000 other dynamic calls, 1 more CPU hour and 10 GB-hours, total 12,200 invocations, 1.061 CPU hours and 13.67 GB-hours |
| Vercel traffic | Assume 3 GB fast data and 1 GB fast origin transfer | Below §6 limits. Reconcile with actual region and traffic meters. |
| Netlify alternative | 159.17 shared credits per §8 | 53.1% of 300, including app and deploys |
| Neon for either | Assume 100 separate 5.55-minute sessions at 0.25 CU plus 60 additional active hours at 0.25 CU | About 17.31 CU-hours. More wakes or scaling can erase headroom. |
| Neon data | 1,000 pages × 50 synthetic rows × 2 KB = 100 MB before indexes. 1,100 × 100 KB returned = 110 MB, plus 1 GB other reads and 2 GB exports = 3.11 GB outgoing | Storage accumulates. Measure backfills, indexes, retries, protocol overhead and retention. |

[Neon Free](https://neon.com/docs/introduction/plans) caps monthly compute at 100 CU-hours and public transfer at 5 GB per project, with 1 GB PostgreSQL storage per project. See [2A evidence](2026-12-31-neon-feasibility.md) for suspension and recovery risks. A long provider sleep should release database connections. Do not poll constantly.

Both examples imply **₹0 incremental platform and database charges only within eligible allowances**. Reserve capacity for other team projects, retries, builds, transfer, provider-specific traffic classification, monitoring, off-site backups and recovery. These are not verified all-service totals. Reject additional admissions before hitting limits, preserve checkpoints and report capacity failures. Never auto-upgrade.

## 17. Outstanding owner decisions

Confirm competition eligibility and processing terms, acceptable regional transfers, SDK and Beta risk, recovery objectives, operational headroom, maximum concurrency and retry budget. Resolve the initial PR timestamp rule separately. Approve a scoped hosted experiment and spending safeguards before provisioning. No approved decision was reopened.

## 18. Recommendation

Prioritize a Vercel Workflows trial **if** eligibility and privacy clear, because durable steps, delayed continuation and deployment pinning directly address AD02. Netlify remains the alternative if those gates fail, provided durable handoff and recovery can be proven despite short retry coverage and region constraints. Neither is approved. If neither passes, return to owner review before introducing additional infrastructure.

## 19. Exact next tests before approval

1. Verify an eligible no-payment account, processing terms, placement, quota counters and a stop policy. Agree latency, completion time, retry and recovery criteria in advance.
2. Under separate authorization deploy a synthetic-only trial. Close the browser immediately after confirmed acceptance and stop the initiating machine. Verify server timestamps, independent completion and durable progress on return.
3. Interrupt before dispatch, after send before acknowledgment, after chunk commit and before continuation. Demonstrate autonomous event-driven recovery, duplicate suppression and bounded attempts without user polling.
4. Force timeout, worker death, stale completion, throttling, permanent failure and authorization revocation mid-page. Verify fencing, no unauthorized writes, visible terminal status, safe manual retry and no premature overall success.
5. Redeploy and roll back mid-import. Check stuck messages, expiry, payload deletion and recovery from PostgreSQL after provider history expires. Inspect logs and metadata for leakage.
6. Measure representative concurrent imports, cross-region latency, Neon wake time, browser-independent recovery, retry amplification and actual provider counters. Simulate quota rejection safely without exhausting shared plans. Complete isolation and backup/restore gates before real private data.

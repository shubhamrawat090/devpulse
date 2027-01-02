# 3C.0C.1 · Provider-neutral durable execution

Follow-up: [3C.0C.3 PostgreSQL schema and migration proposal](postgres-execution-store-design.md) maps these semantics to the current contracts and identifies unresolved compatibility issues.

**Proposed design for review · January 2, 2027.** No schema, adapter, provider or implementation approval. Baseline `143edd4100d072797935090522c6a41cffa775b3` plus the owner's [3C.0B.6 deferral](../../evidence/reviews/2027-01-02-cloudflare-hosted-deferral.md) in the working tree. Cloudflare remains local synthetic only. No account-wide grant, external integration, paid fallback or recurring owner cost.

[PRD R1, R2, R10](../PRD.md) · [AD01–AD05, AD07, AD08](../decision-log.md) · [Approved architecture](architecture.md). Initial work follows verified explicit selection, later work requires Sync now, older coverage requires explicit backfill. No recurring import, continuous webhook or browser-driven recovery. The first implementation would use synthetic inputs exclusively.

## Decision in brief

PostgreSQL owns intent, leases, effects and coverage. A replaceable transport delivers wake-ups at least once. A worker earns permission to commit one bounded page at a time. The same work may be computed twice. Only one guarded transaction may advance a particular checkpoint. This guarantee excludes external side effects. A database row alone cannot wake a worker.

## Reuse and gaps

- Keep the [synchronization boundary](../../src/modules/synchronization/README.md). Identity supplies actors and credential custody, GitHub would verify grants, activity owns record identity and upserts. Synchronization never modifies stories. No secrets, repository data or session cookies in transport.
- [Prisma](../../prisma/schema.prisma) already has User, Session, Account, owner-scoped Source and story evidence. It lacks repository grants, jobs and coverage. Reuse the [actor](../../src/server/identity/actor.ts) and [owned-record pattern](../../src/server/private-records.ts) for requests. Never manufacture browser sessions for workers. Existing capture idempotency protects a different operation and cannot stand in for durable dispatch.
- [Custody](../../src/server/identity/custody.ts) increments Account.credentialEpoch during refresh as well as clearing. Keep this credential race guard unchanged. Introduce a separate monotonic authorization generation so routine successful rotation does not invalidate imports. Future disconnect must coordinate local credential clearing and generation invalidation in one transaction before remote revocation. No new credential store.
- Preserve the [disposable schema](../../tests/execution/disposable.mjs), [transition logic](../../tests/execution/jobs.mjs) and [ten cases](../../tests/execution/contract.mjs) as a reference. They use two test owners, simulated acceptance at claim, one job row per logical ID and four fixed pages. Extract reusable scenario assertions behind a test driver later. Never import destructive setup, injected expiry or synthetic SQL into the app.

## Proposed relational model

Logical relations only. Use opaque random IDs, nonnegative bigint counters without wraparound and UTC instants. Every child references its parent through a composite owner key. Index referencing columns. Never accept a caller-supplied owner.

| Relation | Key and durable facts | Constraints |
|---|---|---|
| SyncConnection | (owner, connection), immutable linked GitHub Account, generation, authorization state, last full success | One per linked account. Add a composite Account(userId, id) candidate key for ownership FK or equivalent reviewed constraint. Restrict to GitHub. Never reuse a removed connection ID. |
| Selection | (owner, connection, repository reference), installation reference, selected flag, grant state | Changes affecting scope advance connection generation. No credential values. |
| Job | (owner, connection, job), logical request key, immutable request fingerprint, kind, generation, selection snapshot, fixed interval, state, fence, lease holder and expiry, next eligible time, failure counters, recovery round, safe error code | Unique (owner, connection, request key). Partial unique index on (owner, connection) for queued/running/waiting/paused. Only running has both lease fields. Index due work and expired leases. |
| Unit | (owner, connection, job, unit), repository reference, activity kind, partition, required flag, checkpoint, revision, completion and covered interval | Foreign keys to job and selection. Unique partition per job. Deterministic order. No mutable live selection silently added. |
| Dispatch | globally unique random dispatch ID, full owned job FK, sequence, due time, pending/accepted/consumed/superseded, relay lease and delivery attempts | Unique (owned job, sequence), one current wake-up. Index pending due and overdue accepted rows. Retain deduplication history through recovery. |
| Effects and coverage | Synthetic effect key (owned job, ordinal). Future activity identity scoped by owner, connection, repository, kind and stable upstream ID. Coverage keyed by owned selection, kind and interval | Use activity's future canonical records across jobs. Link provenance separately. Never count duplicate keys as new work. Coverage cannot skip gaps. |

Job also stores a monotonic progress revision, active unit reference and current dispatch sequence. A claim snapshot includes all three and the unit revision. Each committed page advances the job revision even when the active unit changes. A new dispatch supersedes its predecessor atomically. Use reviewed additive SQL for partial indexes and state checks Prisma cannot express. No migrations in this milestone.

## Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Queued: commit job and intent
    Queued --> Running: claim
    Running --> Running: guarded page or renewal
    Running --> Running: reclaim expired lease with higher fence
    Running --> Queued: yield with new intent
    Running --> Waiting: retry or rate limit
    Waiting --> Running: due claim
    Running --> Completed: last required unit
    Running --> Failed: stop without committed effects
    Running --> Partial: stop with incomplete coverage
    Queued --> Paused: authorization blocked
    Waiting --> Paused: authorization blocked
    Running --> Paused: authorization blocked
    Paused --> Queued: explicit verified recovery
    Failed --> Queued: explicit retry
    Partial --> Queued: explicit retry
    Queued --> Cancelled
    Waiting --> Cancelled
    Running --> Cancelled
    Paused --> Cancelled
    Completed --> [*]
    Cancelled --> [*]
```

Queued means committed work awaiting a claim. Accepted means transport acknowledgment only. Waiting has a durable deadline. A running row with an expired lease is recoverable, never shown as active. Report lifecycle, authorization and executable lease separately. Block overlay takes precedence even before paused state is materialized. Failed and partial end automatic attempts. Partial means some persisted progress but an incomplete required interval. Completed and cancelled cannot be reopened. Reject unrelated submissions while a job occupies the connection. Explicit retry must reacquire the slot.

## Transaction protocol and invariants

Use short PostgreSQL READ COMMITTED transactions with explicit locks, unique constraints and conditional writes. Lock in order User → Account → connection → job → dispatch → units → activity keys in deterministic order, skipping unused rows. Take shared locks on eligibility and authorization rows for work, exclusive locks for changes. Serialize admission on the connection. Never upgrade a shared lock in place. Relay bookkeeping touches only dispatch rows and never takes earlier locks. Bound lock and statement waits. On deadlock roll back and retry the whole transaction within a bounded budget.

1. **Admit.** Derive owner from a valid server session. Check enabled and verified user, linked account, individual repository access, installation and organization permissions and explicit selection. Obtain remote proofs outside transactions, then compare the same generation and selection under locks. Atomically persist approved selection, fixed units, job and initial pending dispatch. One stable request key plus canonical immutable inputs (kind, scope, generation and requested window) identifies a logical request. Server-generated cutoffs are frozen on first admission. Equal replay returns the original job even after completion. Different input conflicts. Foreign and absent IDs are indistinguishable.
2. **Deliver.** A trusted relay atomically reserves due intents with an expiring relay lease, commits, then sends outside SQL. Retry uncertain delivery with the same dispatch ID. Acknowledgment updates only matching pending rows and relay version. A delivery can beat acknowledgment. Never regress consumed state. A trusted independent recovery mechanism must revisit pending, overdue accepted and expired running work even after process loss. It drains existing work only. No automatic creation of new syncs.
3. **Claim.** Authenticate delivery and resolve the opaque dispatch to its owned job. Re-read under locks. Require matching current dispatch, snapshot generation, active grants, expected fence and checkpoint revision. Fresh random holder per claim. Conditionally update a queued job, a due waiting job or a running job with expiry ≤ database clock. Reclaim may reuse the current consumed dispatch after expiry only. Increment fence, set running and expiry and consume dispatch atomically. Require one returned row. Duplicate, early, stale or terminal delivery cannot mint authority. Expired recovery must also work when no duplicate arrives.
4. **Renew.** Proposed 60-second lease mirrors the harness. Renew around 20 seconds, bounded by a slice deadline. After locking use PostgreSQL clock_timestamp(), never worker time. Require current owner, connection, generation, job, dispatch, running state, holder, fence, unit revision and strictly live expiry. Extend to database now plus lease duration without changing fence. Serialize renewal and page commits per holder. Zero rows, timeout or uncertain renewal stops work until ownership is confirmed. Expired leases cannot be revived.
5. **Compute.** Load one unit and revalidate grants on resume, before reading and before committing affected work. Keep network, credentials and computation outside transactions. A trusted validator binds fresh proof to the exact immutable scope and generation. Unknown or invalid authorization fails closed. No remote check can eliminate the interval between a provider change and its local observation. Database guarantees begin at local serialization.
6. **Commit page.** Under locks repeat eligibility, current generation and full lease predicates. Check expected unit and cursor revision. Insert or reconcile effects and update coverage, then advance unit revision and job progress together. Final conditional job write rechecks expiry against database time and the same fence and expected prior job revision. Increment job revision once. Zero rows throws and rolls back every effect. The final guarded write is the lease decision point. A delayed COMMIT cannot interleave another claim while locks are held. At slice end atomically finish, or clear lease and enqueue the next dispatch with a higher sequence. In-slice continuation keeps the lease. Overall success advances only when all required coverage is proven under the same scope.
7. **Revoke or cancel.** Revocation, deselection, suspension and disconnect block the connection, increment generation and invalidate active work and dispatches atomically. Suspend the job for reconnection. Account disablement must participate in the same eligibility checks. An old worker cannot substitute a new generation. Owner cancellation needs a valid local actor but no live upstream grant or worker lease. Lock job, invalidate fence, clear lease and supersede dispatch. If a page wins first its committed effects remain. If cancellation wins, subsequent writes fail. Completed work stays completed. Cancellation is not deletion.
8. **Explicit recovery.** Require authorization again. Retry the same job and safe cursor only for identical principal, selection, scope and interval. On reconnection record prior generation and recovery round, rebind under exclusive lock to the verified new generation, raise fence and issue a fresh dispatch. Never revive old leases. For changed scope leave blocked until cancelled and a separately authorized job is admitted. Never reset cumulative diagnostics.

## Checkpoint and recovery rules

Example of a typed unit checkpoint after one committed synthetic page:

```json
{"v":1,"unit":"u1","revision":1,"nextPage":1,"nextCursor":null,"safeThrough":null,"done":false}
```

The unit row supplies owner, job, immutable scope, partition and fixed half-open UTC window. Zero-based nextPage 1 means page 0 is already durable. Ordinal is diagnostic for cursor sources. Prefer typed columns with bounds and schema version. Accept only validated, bounded continuation data, never arbitrary URLs, response bodies or tokens. Treat cursors as private. Null safeThrough makes no coverage claim. Never infer completion from a null cursor alone. Use a source-specific end condition and record verified intervals. Unknown versions or malformed positions block writes and require review.

On lost commit acknowledgment, read the primary using the owned job and unit keys. If revision advanced, resume from the stored next position. Otherwise replay only after confirming a live claim. Never replay a cached page against a later revision. For invalidated cursors restart the affected range from its last proven boundary with overlap and canonical deduplication. Keep the original upper bound. Do not overwrite newer facts with stale versions. Initial 90-day PR timestamp semantics remain open under [architecture](architecture.md).

| Failure | Required behavior |
|---|---|
| Crash before send, after send or after acceptance | Committed intent survives. Reconcile by dispatch ID, redeliver after bounded timeout. Late acknowledgment cannot overwrite newer state. |
| Crash mid-page or expiry during inserts | Roll back the entire page. Recover on lease expiry with a higher fence. A scan candidate is only a hint. |
| Database outage or unknown commit outcome | Stop, retry reconciliation after recovery. Never report success from memory. |
| Transient task failure | Under full lease guard increment consecutive failures at this checkpoint and release lease. Proposed attempts 1 and 2 schedule waiting with jitter up to min(60 s, 2 s × 2^(failures−1)). Third failure stops. Successful progress resets only the consecutive counter. |
| Backpressure or quota | Respect the latest applicable retry-after or reset time as a floor. Persist due time, release lease and request delayed delivery. No busy waiting, paid fallback or early retry. |
| Repeated worker loss or delivery failure | Bound consecutive no-progress reclaims and relay retries independently. Proposed three expiries or five failed sends per unchanged position. Reconciler locks the connection and job, rechecks no live holder and current dispatch, retires it and stops as failed or partial. Never infer nonacceptance from silence. |
| Invalid credentials, unverifiable grants or stale worker | Pause on authoritative denial or uncertainty through a generation-checked control transaction. Stale holders only stop. Missing, invalid or expired refresh credentials require reconnection. |
| Permanent input error or exhausted budget | Fail or mark partial, clear lease and supersede intent in the same transaction. Preserve prior pages. Explicit retry starts a new budget round. |

Propose a finite per-round elapsed budget for repeated quota deferrals. If the next legal attempt exceeds it, stop for explicit recovery without shortening the upstream wait. Keep the floor even across manual retry. No executor or recovery source means no liveness guarantee.

## Provider-neutral contract

| Port | Responsibility |
|---|---|
| Application commands | Admit, get status, cancel and explicitly recover through the existing session boundary. Return owner-safe projections only. |
| Execution store | Enforce transactions above for admit, reserve delivery, acknowledge, claim, renew, commit page, defer, stop and revoke. Return typed outcomes such as acquired, stale, blocked, not due and terminal. |
| Delivery adapter | Accept an opaque dispatch ID and earliest eligible instant. Return accepted, rejected or unknown. Authenticate inbound delivery, support duplicate-safe redelivery and delayed wake-up. Keep transport receipts private. No direct activity writes or credentials in the envelope. |
| Recovery driver | Independently revisit due intents and lease expiry, including the first handoff gap. Require evidence of restart survival and bounded backlog before provider approval. Local tests advance simulated delivery explicitly. |
| Slice runner and task | Resolve current state through the store. Claim, fetch bounded synthetic input, validate, commit or defer, then acknowledge delivery only after durable disposition. A task supplies candidate effects and next position and cannot choose its owner, fence or grants. |

Adapters cannot mark a job complete, own retry budgets or turn an accepted message into a running state. Persist retry eligibility before requesting delivery. A local fake models duplication, timeouts, loss and reordering without provider SDKs. Future transport must demonstrate independent wake-up at ₹0 before any hosted claim.

## Observability and privacy

Owner-only status includes safe state, coverage, last success, next eligible time and actionable category. Distinguish empty, incomplete and blocked results. Use private no-store responses. Log only random correlation references, transition, bounded timing, counts and allowlisted codes such as LEASE_LOST, AUTH_BLOCKED, RETRY_EXHAUSTED or DELIVERY_UNKNOWN. Count queue age, overdue dispatches, expired leases, stale write refusals and retries without owner labels. No raw exceptions, SQL, headers, identifiers from upstream, cursors, URLs, contents or credentials. Fail closed on unknown errors. Test logs, traces, job records and fake envelopes with synthetic canaries.

## Contract parity and acceptance

Map the [ten existing scenarios](../../tests/execution/contract.mjs) to the new driver. Prior [CI evidence](../../evidence/sessions/2027-01-02-synthetic-execution.md) covers only the original harness. All proposed tests are **not run**.

| Case | Required assertion |
|---|---|
| 01 Normal | Ten sequential jobs across two owners each finish four pages with exactly ordinals 1–40. |
| 02 Foreign owner | Read, claim, page, cancel and fail attempts disclose nothing and change nothing. |
| 03 Simultaneous claims | Two independent clients race on one snapshot. Exactly one obtains fence 1. |
| 04 Duplicate identities | Repeated request returns the same job. Reused dispatch cannot attach to another job. Active and completed duplicates have no effects. |
| 05 Half-page failure | Fault after five inserts leaves zero committed effects and revision zero. Retry reaches forty. |
| 06 Lost acknowledgment | A commits ten and disappears. After expiry B reads nextPage 1, claims a higher fence and ends with forty unique effects. |
| 07 Expiry and fencing | Old worker fails renewal and writes before and after takeover. New holder alone advances. |
| 08 Revocation | After page one, stale and forged-generation attempts fail. Ten effects remain. Assert authorization blocked and non-executable independently of recorded state. Harness retains running, proposal explicitly pauses. |
| 09 Cancellation | Cancel after page three. Final page and reclaims fail. Thirty committed effects remain. |
| 10 Exhaustion | Fail three times at the same position. Reject early delivery and stale leases. Keep ten effects and no automatic fourth claim. Harness uses queued then failed. Proposal uses waiting then partial with exhausted reason. |

## Implementation gates for owner review

1. **Contract first.** Approve state semantics, schema outline and budgets. Define framework-independent ports and synthetic driver. Confirm no browser, provider, real records or credential dependencies.
2. **Store after separate migration review.** Exercise additive constraints on disposable PostgreSQL only. Run all ten parity cases plus cross-job uniqueness, concurrent admission, generation change during writes, renewal versus reclaim, expiry inside commit, cancellation versus completion and stale cursor tests. Require automatic cleanup and no application data access.
3. **Recovery simulation.** Inject loss before dispatch, duplicate and reordered delivery, late receipts, unavailable database, delayed retries and restart with empty process memory. Assert deterministic recovery or bounded visible stop, no extra effects and zero canary leakage. Verify owner status isolation.
4. **Separate future decision.** No real import or hosted work under this design. Require reviewed authorization integration, independent delivery evidence after browser closure, privacy review and complete ₹0 feasibility before selecting any executor.

**Open decisions:** approve one unfinished job per connection and paused-slot behavior, initial lease and retry values, maximum quota deferral and relay timeouts, recovery after reconnect, deduplication retention and checkpoint sensitivity. Confirm the PR inclusion timestamp and overlap policy separately. Decide how a future independent wake-up source can satisfy AD02 without paid infrastructure. Until then provider selection and hosted execution stay deferred.

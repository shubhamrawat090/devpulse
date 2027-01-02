# 3C.0C.3 · PostgreSQL execution store design

**Proposal for owner and migration review · January 2, 2027. No DDL applied.** Baseline `143edd4100d072797935090522c6a41cffa775b3` plus the uncommitted [execution design](durable-execution-design.md), [contracts](../../src/modules/synchronization/execution.ts), [fake](../../tests/execution/synthetic.ts) and [owner deferral](../../evidence/reviews/2027-01-02-cloudflare-hosted-deferral.md). Preserve [AD01–AD05, AD07 and AD08](../decision-log.md) and [R1, R2 and R10](../PRD.md). No external imports, provider selection, hosted execution or recurring cost. First database work would be synthetic and disposable only.

## 1. Fit with the working tree

- The [Prisma schema](../../prisma/schema.prisma) has no job tables. Follow Source and Story's composite ownership pattern. Existing User.id, Account.id, Account.userId and Account.accountId are text. The [identity migration](../../prisma/migrations/20261231000000_identity_and_private_sources/migration.sql) already restricts Account to GitHub. Its unique (userId, providerId) and (providerId, accountId) do not provide the exact owner, local row and external identity tuple. Add a non-partial unique key on Account("userId", "id", "accountId"). This redundant key lets the FK pin all three values, including against in-place identity changes. Do not copy tokens.
- [Credential custody](../../src/server/identity/custody.ts) increments credentialEpoch during refresh and clearing. That counter protects exchange races. A separate connection generation protects sync grants. Successful ordinary token rotation must leave it alone. A missing, expired or unverifiable grant blocks work. Resolve in-flight rotation under custody rules, never infer a new authorization from a changed credential epoch.
- Keep [ExecutionStore](../../src/modules/synchronization/execution.ts) as the internal behavioral boundary. Map Job.activeUnit and Job.dispatch by joining the two pointers below. Retain the last unit and dispatch even at completion. Return a single consistent projection in one SQL statement or under locks. Lease is a projection of a running job, never a second writable record. Serialize bigint losslessly. Convert timestamptz(3) to exact epoch milliseconds and reject unsafe numeric inputs. Generate real opaque UUIDs in the future store. The fake's readable names remain fixture labels.
- Compatibility gaps requiring explicit translation: Admission lacks an immutable unit plan and fixed interval. Resolve a trusted synthetic plan server-side before admit. A future grant service, not a numeric argument alone, must authorize recovery. The fake's acknowledge(id) cannot fence competing relays. Keep it as a monotone delivery observation only. Add an internal reservation/version-aware relay port before implementing real sends. Keep transport payload limited to Wake. No client chooses owner, fingerprint, generation, counter or task results.

## 2. Relational specification

Physical names below are proposed lowercase PostgreSQL names mapped to Prisma via explicit mappings. All columns NOT NULL except those marked ?. Every table also has created_at timestamptz(3) default current_timestamp. Use finite instants, UTC, half-open intervals and nonempty bounded text. UUID identifiers are generated once and never reused. Counters are nonnegative, fail on overflow and never wrap. State and kind lists below are exact text CHECK sets. Every key abbreviation expands to actual columns in that order, including on children.

| Key | Expansion |
|---|---|
| C | owner_id text, connection_id uuid |
| S | C, selection_id uuid |
| J | C, job_id uuid |
| U | J, unit_id uuid |
| D | J, dispatch_id uuid |

Use ON UPDATE RESTRICT and ON DELETE RESTRICT on parent references unless specified. Each child has exactly one referenced parent. Index FK prefixes not already covered by a leading index. No polymorphic resource identifier may substitute for a typed FK.

### SyncConnection · sync_connection

- PK C. account_row_id text, github_subject text, auth_generation bigint default 1 CHECK > 0, auth_state text in (active, blocked, disconnected), last_full_success_at timestamptz(3)?, last_success_scope bytea?.
- FK (owner_id, account_row_id, github_subject) → Account("userId", "id", "accountId"). UNIQUE(account_row_id). Account already references User. Zero or one connection per Account. Treat identity columns as immutable. Success fields must be both absent or both present with a 32-byte scope hash. Clear or invalidate the summary when scope changes. Never use this summary alone to infer coverage.
- Restrict protects against accidental deletion but can block existing User → Account cascades once populated. Before any persistent writes, coordinate the approved user deletion path to purge dependent private records and the connection first in the deletion transaction. Ordinary disconnect preserves history. If that path is unavailable, keep writes disabled.

### Selection · sync_selection

- PK S, FK C → sync_connection. repository_ref text, installation_ref text, selected boolean default false, grant_state text in (verified, unknown, denied), verified_at timestamptz(3)?. Both references 1–128 bytes, synthetic only in the first slice. UNIQUE(C, repository_ref, installation_ref). A connection has zero or more selections. Keep old bindings as deselected records rather than retargeting an ID.
- CHECK verified requires verified_at. A selected but denied row is possible and must not execute. Only one active installation per repository by the partial index below. Selection is the owned resource anchor. If a future resource table replaces the references, require an FK including C to that table before importing anything. No FK to personal learning resources is needed. Any future Source link must reference Source(ownerId,id) with the same owner, plus a connection-scoped association for imported data. An opaque upstream string cannot prove access.

### Job · sync_job

- PK J, FK C → sync_connection. request_key uuid, fingerprint bytea, scope_hash bytea, admitted_generation bigint, generation bigint, kind text in (initial, incremental, backfill), window_start and window_end timestamptz(3), state text in (queued, running, waiting, paused, partial, failed, cancelled, completed). UNIQUE(C, request_key). Both hashes exactly 32 bytes. CHECK 0 < admitted_generation <= generation and window_start < window_end. Immutable admission fields include the original generation, scope and interval. Compare the original request fingerprint on replay, never a recomputed current time.
- active_unit_id uuid, dispatch_id uuid, revision bigint default 0, fence bigint default 0, holder uuid?, expires_at timestamptz(3)?, failures integer default 0, recovery_round integer default 0, no_progress_expiries integer default 0, retry_floor timestamptz(3)?, round_deadline timestamptz(3), error_code text? in (transient, quota, exhausted, invalid_input, authorization, delivery, lease_lost). CHECK round_deadline > created_at. CHECK failures BETWEEN 0 AND 3 for proposed three-failure policy. All counters nonnegative. CHECK ((state='running' AND holder IS NOT NULL AND expires_at IS NOT NULL) OR (state<>'running' AND holder IS NULL AND expires_at IS NULL)).
- FK (J, active_unit_id) → sync_unit(U) and FK D → sync_dispatch(D), both ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED to allow a job and its children to be inserted or purged together. Preallocate IDs. Reverse child FKs remain immediate. The pointers cannot select another job's rows even under the same owner. Do not FK job generation to the current connection generation. Historical and paused jobs intentionally retain old generations.

### Unit · sync_unit

- PK U, FK J → sync_job, FK S → sync_selection using the same C. selection_id uuid, activity_kind text in (fixture, commit, pull_request, pr_commit), partition_key text (1–128 bytes), ordinal integer >= 0, required boolean default true. UNIQUE(J, selection_id, activity_kind, partition_key), UNIQUE(J, ordinal). One or more immutable units per job, in ordinal order. Require at least one required unit at admission. Unit membership plus immutable job scope_hash freezes the approved plan. No implicit expansion after selection changes.
- checkpoint_version smallint default 1 CHECK = 1, revision bigint default 0, next_page bigint default 0 CHECK BETWEEN 0 AND 9007199254740991, next_cursor text? (1–2048 bytes if present), safe_through timestamptz(3)?, done boolean default false. CHECK done implies next_cursor IS NULL. For fixture CHECK next_cursor IS NULL, safe_through IS NULL, next_page = revision, next_page BETWEEN 0 AND 4 and done = (next_page = 4). Restrict initial implementation to fixture via a separate CHECK (activity_kind = 'fixture') until reviewed expansion.
- These columns encode Checkpoint.v, unit, revision, nextPage, nextCursor, safeThrough and done. No free-form JSON. Application rejects unknown fields, bad shapes, secrets and unsafe cursors. SQL checks expected prior position and bounds against the job. A null cursor alone never means complete. Fixture admission uses one partition and four pages. Multiple units need separate acceptance tests.

### Dispatch · sync_dispatch

- PK D, FK J → sync_job. UNIQUE(dispatch_id) for opaque callback lookup, UNIQUE(J, sequence_no). sequence_no bigint CHECK > 0, state text in (pending, accepted, consumed, superseded), due_at timestamptz(3), next_attempt_at timestamptz(3), accepted_at timestamptz(3)?, relay_holder uuid?, relay_until timestamptz(3)?, relay_version bigint default 0, sends integer default 0. CHECK next_attempt_at >= due_at. CHECK accepted implies accepted_at IS NOT NULL. Relay fields are both null or both present and state pending or accepted. Counts nonnegative.
- One job has a history of dispatches. The job pointer selects the only authoritative one. A consumed dispatch can remain current during a lease and expiry takeover. Supersede the previous row before inserting a successor. Keep a closed job's last dispatch addressable for diagnostics. An accepted receipt grants no execution rights.

### Effects and coverage · sync_effect and sync_coverage

- sync_effect: U plus effect_key text (1–128 bytes), page_revision bigint CHECK > 0, ordinal integer CHECK BETWEEN 1 AND 40, synthetic_value integer. PK (U, effect_key), UNIQUE(U, ordinal), FK U → sync_unit. For fixtures require synthetic_value = ordinal and effect_key = ordinal::text. CHECK page_revision BETWEEN 1 AND 4 and ordinal BETWEEN 10*(page_revision-1)+1 AND 10*page_revision. One unit has 0–40 immutable effects. Enforce the exact ten expected ordinals per committed page in SQL. Duplicate inserts abort rather than disappearing behind conflict-ignore.
- sync_coverage: U plus from_at and until_at timestamptz(3), proven_revision bigint CHECK > 0. PK (U, from_at, until_at), FK U → sync_unit, CHECK from_at < until_at. Zero or more immutable proven intervals per unit. Derive selection and kind through the unit. Insert only verified subranges inside the frozen window. Fixture emits one full interval at completion. Across jobs union intervals only for matching scope and kind, merge overlap without bridging holes. Require every required partition before advancing global success. Backfill cannot regress the latest boundary.
- These are fixture effects and historical coverage evidence. For real ingestion activity must own canonical records unique by (C, repository, activity kind, stable upstream key) with a freshness rule and owned provenance links. Per-job uniqueness cannot deduplicate across imports. Do not enable real imports with this design alone.

### Exact index predicates

Illustrative schema specification only. These predicates do not depend on volatile clock expressions.

```sql
CREATE UNIQUE INDEX sync_job_one_unfinished ON sync_job (owner_id, connection_id)
  WHERE state IN ('queued','running','waiting','paused');
CREATE UNIQUE INDEX sync_selection_one_active ON sync_selection (owner_id, connection_id, repository_ref)
  WHERE selected;
CREATE UNIQUE INDEX sync_dispatch_one_open ON sync_dispatch (owner_id, connection_id, job_id)
  WHERE state IN ('pending','accepted');
CREATE INDEX sync_dispatch_due ON sync_dispatch (next_attempt_at, dispatch_id)
  WHERE state IN ('pending','accepted');
CREATE INDEX sync_job_expired ON sync_job (expires_at, owner_id, connection_id, job_id)
  WHERE state = 'running';
```

Paused occupies the slot. Partial and failed require explicit recovery and must reacquire it. The dispatch index enforces at most one open row, not pointer consistency or a live relay. Use regular indexes on unit(S), dispatch(J, sequence_no) via its unique key and selection(C) via its PK. No duplicate index for a key prefix.

## 3. Write protocol and concurrency

Use PostgreSQL 17 READ COMMITTED with explicit row locks and guarded DML, one short transaction per operation. Require bound parameters, fully qualified names and bounded statement/lock timeouts. No external I/O inside a transaction. A future dedicated executor role should have EXECUTE only on reviewed, fixed-search-path transition routines, no arbitrary table writes. A migration owner is separate. Until grants and routines are reviewed, guards describe the compliant writer path only. No implicit RLS claim.

**Order:** User → Account → connection → affected selections sorted by ID → job → dispatch → units sorted by ID → effects and coverage sorted by key. Pre-read IDs as hints, then reload and validate after locking. Use FOR SHARE on eligibility and grant rows for work, FOR UPDATE from the outset for rows being changed. Admission, explicit recovery, connection transitions and final success writes lock connection FOR UPDATE. For simplicity every page transaction takes that exclusive connection lock to avoid an upgrade at completion. Job writers take FOR UPDATE. Read-only claim snapshots are never authority. Serialize all selection changes through connection, including new rows, to prevent phantoms. Skip unused locks. A standalone relay transaction may touch dispatch only and must not subsequently lock a parent. Scan candidates without holding locks into a transaction that begins earlier in the order.

**Common guard G:** derive owner from the existing server actor for commands. For internal processing authenticate the worker separately and resolve only an opaque dispatch ID through the unique index. Never accept browser ownership or a transport-supplied lease. Require enabled, verified user, matching linked account and stable subject, active connection, selected repositories and current individual, installation/organization and DevPulse grants. Validate fresh proof outside locks and bind it to the exact scope and generation. Under locks compare expected and stored C, J, generation, current dispatch, fence, job revision, active unit and unit revision. For lease writes additionally require running, matching holder and expiry and expiry strictly greater than clock_timestamp(). No worker may supply a later clock. On mismatch roll back and return a sanitized refusal. A foreign and absent record both yield missing. User cancel and disconnect need authenticated ownership but no live upstream grant.

### Admission and delivery

```text
BEGIN lock eligible parents and C exclusively
verify active generation and stable selection against prepared proof
lookup (C, request_key) under lock
  same admitted generation and canonical fingerprint -> return original snapshot
  same key with changed intent -> conflict
reserve job, first unit and dispatch UUIDs
insert queued job with fence/revision 0 and both pointers
insert frozen units and pending dispatch #1 due now
validate nonempty required set and current pointers, COMMIT
```

Commit selection with admission when required. A changed selection advances generation before freezing new intent and invalidates prior work first. Reject a busy connection rather than quietly replacing it. On a uniqueness race roll back, then read the winner through owner scope. Only matching intent is replay. Include stable requested scope, operation and requested interval in a versioned canonical fingerprint. Preserve server-chosen cutoffs on replay. Do not log raw input.

```text
BEGIN reserve eligible pending or overdue accepted dispatch FOR UPDATE SKIP LOCKED
if due, no live relay and below budget: increment relay_version and sends,
  set relay_holder and relay_until, return dispatch ID and reservation, COMMIT
send Wake outside SQL, using the same ID on uncertain acceptance
BEGIN conditional update by ID, relay version, holder, live relay and open state
  accepted -> record receipt and schedule bounded missing-claim check
  unknown/rejected -> preserve any prior acceptance and schedule bounded retry
  clear reservation, COMMIT
```

No current pointer can be replaced without retiring the prior wake in the same transaction. Late receipts after consumption or replacement affect zero rows. A lease-expired relay may be replaced. The delivery budget is distinct from task attempts. On exhaustion use a separate parent-first transaction to recheck no live worker, retire intent and expose a recoverable stop. Pending intent survives a crash before dispatch. Independent wake-up and scanning remain unsolved without a future executor.

### Claim, renewal and page commit

```text
BEGIN lock parents, job, current dispatch and active unit in order
check G without lease, expected position and matching generation
check due_at and retry_floor using DB time, round budget still open
require (queued or waiting with pending/accepted dispatch)
     OR (running with consumed dispatch and expires_at <= clock_timestamp())
on expiry increment no-progress counter, stop if budget exhausted
conditional UPDATE job matching snapshot and eligibility:
  set state running, fence = fence + 1, holder = fresh UUID,
      expires_at = DB now + 60 seconds
require exactly one row, consume dispatch and clear relay reservation
COMMIT then return lease from stored values

RENEW in a separate transaction with ordered locks and G including lease:
  conditional UPDATE expiry to DB now + 60 seconds only if later than old expiry
  require current revision, holder, fence, exact prior expiry and live DB clock
  COMMIT then return stored expiry, never increase fence on renewal
```

Use clock_timestamp() after lock waits, never transaction start time. Store and return millisecond precision consistently. Reject an expired lease even if no replacement exists. A higher fence on takeover permanently invalidates earlier holders. Stop on unknown renewal until reconciled. Serialize renewal and commit by holder. Proposed 20-second renewal cadence, bounded slice and no-progress limits require review.

```text
prepare one candidate page and refresh proof outside SQL
BEGIN lock in order, C exclusive, job and affected units FOR UPDATE
check G including live lease, exact old cursor and unfinished unit
validate schema v1, expected next page, immutable window and partition
insert deterministic page effects, assert exact expected set
insert proven coverage if any, reject gaps claimed as covered
UPDATE unit WHERE U and prior revision and not done
  SET revision = revision + 1, next_page = next_page + 1,
      next_cursor, safe_through and done from validated transition
require one row, choose next unfinished required unit in ordinal order
if all required units done and complete intervals proven:
  update connection success only for current generation and scope
  retain last unit, finish job, clear lease
else continue under same lease with refreshed position
  or yield by retiring dispatch, inserting successor and clearing lease
last statement: conditional UPDATE job WHERE full prior job and lease guard
  AND expires_at > clock_timestamp() AND generation still matches locked C
  AND old active unit now has expected old unit revision + 1
  SET revision = revision + 1, active pointer, dispatch pointer, state,
      lease fields, failures = 0 and no_progress_expiries = 0
if row count differs from one ROLLBACK all writes, otherwise COMMIT
```

For yield, lock current dispatch before units and allocate the fresh successor ID in the same transaction. Use the old job pointers in the final predicate, not a comparison against an already advanced unit snapshot. Do not advance overall success from a completion flag without coverage. The guarded final write is the linearization point for expiry. COMMIT may finish after the lease deadline. Row locks exclude takeover until it finishes. This does not promise a physical commit timestamp before expiry.

- Failure after any fragment, constraint violation or crash before commit leaves no visible page. Release or reclaim only against the last committed revision.
- On lost acknowledgment read the primary using J and U. Advanced revision means discard the old candidate and resume from stored state. If unchanged, confirm authority or reclaim after expiry before replay. If outcome remains uncertain, stop. A replay with stale position fails even under the same holder. No external exactly-once guarantee.
- Retry SQLSTATE 40P01 or 40001 only after full rollback, with fresh reads, bounded jitter and at most three transaction attempts. Never blindly retry unknown COMMIT, FK violations or arbitrary unique conflicts. Avoid lock inversion with deletion, credential rotation and cleanup. An expired or stale worker cannot record even a failure.

### Failure, cancellation and authorization

```text
DEFER: lock as for page, require G, increment failures and persist retry floor
  retire current dispatch, clear lease, keep checkpoint
  if retryable and in budget -> waiting plus new pending dispatch with sequence+1
  else -> partial if progress exists, failed otherwise, no open wake
  finish with conditional live-lease job update or roll back

CANCEL: lock owned parents then job and dispatch, recheck cancellable state
  queued/running/waiting/paused -> cancelled, fence++, clear lease, retire wake
  completed/cancelled cannot reopen, preserve committed pages

REVOKE: lock Account and C exclusively, recheck expected authorization version
  on disconnect clear credentials through custody in this same transaction
  bump auth_generation, block/disconnect C, invalidate affected selection grants
  pause unfinished work, increment fence, clear lease and retire dispatch
  COMMIT before any remote revocation attempt

RECONNECT: verify identical principal and explicit selection outside SQL
  under exclusive locks recheck proof and expected blocked generation
  increment generation again, record verified grants and activate C
  do not restart any job

RECOVER: require authenticated owner, full expected old position and current proof
  require paused/partial/failed, no other occupant, retry floor elapsed
  require identical frozen scope and principal, reject changed scope
  bind job to verified current generation, retain original admitted_generation
  increment fence and round, reset round counters and deadline
  preserve unit positions, retire old wake, insert fresh dispatch, queue atomically
```

For recovery compare the job's old generation to the expected old snapshot and the new grant to the connection independently. Never let a stale worker rebind itself. Disconnect races serialize with commit. If the page commits first it remains historical. If revocation wins no old page can commit. Apply the same invalidation protocol to permission loss, deselection, membership changes and disabled users. A remote change not yet observed cannot be serialized locally.

Carry retry_floor through cancellation-independent recovery and pause. Mirror the fake's third consecutive failure stop and deterministic 2/4 second test delays. Production proposal uses capped jitter with an upstream floor, three no-progress expiries and five delivery attempts, subject to owner approval. A due waiting job re-enters running only by claim. A paused job with changed scope needs owner cancellation before separate admission. Unlike the fake's reconnect toggle, a fresh generation on reconnect invalidates proofs issued while blocked. Update parity fixtures deliberately before store comparison.

## 4. Invariant enforcement matrix

These are **proposed** mechanisms. None of the new constraints exists today.

| Invariant | Enforcement and residual risk |
|---|---|
| Parent identity and owner/connection boundaries | Composite unique keys and FKs reject mixed tuples. Actor authentication, ownership predicates on reads and trusted grant mapping are separate application obligations. |
| Correct active unit and dispatch | Deferred composite FKs guarantee same job at commit. Transactional SQL checks state, membership, current sequence and completion. |
| One unfinished job, selected installation and open intent | Partial unique indexes enforce at most one per key. Admission SQL ensures at least one required unit and initial wake. |
| Logical replay and stable payload | Unique request key per C, unique dispatch ID and sequence in PostgreSQL. Canonicalization in application, comparison under lock. |
| Lease shape and monotonic authority | CHECK for nullability and bounds. Guarded SQL controls fence increments, renewal, generation, holder, deadlines and transitions. CHECK alone cannot compare previous rows. |
| Same-page duplicates and stale snapshots | PK, unique ordinals and CHECK bounds plus revision compare-and-swap in one transaction. No automatic cross-job or external deduplication. |
| Checkpoint format and coverage | Typed columns and CHECKs enforce fixture shape. Application validates semantics. Guarded SQL checks intervals and exact counts. Upstream completeness remains unproven. |
| Atomic effects, progress and success | Single PostgreSQL transaction plus rollback on any failed count or deferred constraint. Requires restricted writers and verified store implementation. |
| Authorization and cancellation | Parent locks and generation/fence checks serialize observed changes. External grant freshness, proof and revocation confirmation require integration tests. |
| Delivery, retries and cleanup | SQL schedules eligibility and prevents stale callbacks. Independent wake-up, actual provider redelivery and cost remain unproven. |
| Confidentiality | Minimal schema, role separation, owner-filtered projections and allowlisted errors. FKs cannot prevent cross-tenant reads or raw error logging by privileged code. |

## 5. Additive rollout and rollback

1. **Rehearse baseline.** On disposable PostgreSQL 17 only, migrate a clean database to the current revision and seed synthetic users, accounts and private records with the existing client. Record row counts, constraint names and current schema. Verify github_identity, identity uniqueness and FK actions. Also test an empty install. No existing data establishes repository consent, so backfill zero connections, selections, jobs or grants.
2. **Prepare the parent key.** Add the Account composite unique index and corresponding Prisma candidate key. Existing id uniqueness implies no duplicate tuples. Assess table size and lock budget first. A regular unique build blocks writers. For a populated target requiring concurrent creation, use a separately reviewed nontransactional migration step, verify index validity and reconcile any invalid build before retry. Do not run CREATE INDEX CONCURRENTLY inside a transaction. No live rollout authorized.
3. **Create an empty graph.** In a reviewed atomic migration create connection, selection, job without its two outgoing child pointers' FKs, unit, dispatch, effect and coverage tables in order. Add forward FKs, indexes and finally deferred pointer FKs. Validate constraints immediately on empty tables. If a later populated-table FK or CHECK needs NOT VALID, schedule explicit VALIDATE CONSTRAINT before enabling writes. That option does not apply to uniqueness. No edits to historical migrations.
4. **Check schema fidelity.** Review generated SQL for composite relation aliases, referential actions, cycles, custom partial indexes, deferral and checks. Keep unsupported features in reviewed SQL. Rebuild from history and inspect pg_constraint, pg_index and pg_get_expr predicates, validate new Prisma client generation and inspect drift. Test old-client read/write behavior and account deletion before any runtime activation.
5. **Deploy inert first.** Restrict privileges, coordinate disable/disconnect/delete paths on every writer, prohibit mixed versions that can clear grants without invalidation, then enable synthetic-only store tests. No actual executor, private data or external calls. Runtime enablement requires a new decision.
6. **Rollback.** A failed transactional migration rolls back that transaction only. Reconcile earlier standalone indexes separately. Before data exists removal still needs dependency and migration-history review. After writes, halt admission, claims and relay, fence in-flight work under locks, preserve pending and uncertain delivery evidence and inspect recovery state. Keep a compatible control path for revocation. Prefer forward repair. Do not downgrade to an unsafe writer, reset the schema, drop data or replay an uncertain dispatch. Restore only from a validated recovery point with explicit reconciliation and authorization.

Retention must cover the maximum supported retry, delayed delivery and audit horizon. Keep job keys, immutable fingerprints and dispatch identifiers while replays are possible. Never prune active, paused or recoverable progress. Initially disable routine pruning. Before pruning design tombstones or explicitly bound the idempotency guarantee. Archive or preserve coverage needed across jobs. To purge an authorized terminal graph lock parent first, defer the two pointer checks, remove coverage/effects, units, dispatches and job together, then remove unreferenced selections and connection if authorized. Apply deletion/privacy obligations separately. Never preserve credentials for deduplication.

## 6. PostgreSQL acceptance plan

[3C.0A evidence](../../evidence/sessions/2027-01-02-synthetic-execution.md) covers the isolated [SQL harness](../../tests/execution/jobs.mjs) and [ten scenarios](../../tests/execution/contract.mjs). [3C.0C.2 evidence](../../evidence/sessions/2027-01-02-synthetic-driver.md) covers the [in-memory suite](../../tests/execution/contract.test.ts). Neither exercised these tables. **All new database cases are NOT RUN.**

Use the [Foundation workflow](../../.github/workflows/ci.yml) disposable PostgreSQL service only after approval. Keep [guard tests](../../tests/execution/guard.mjs) and [disposable setup](../../tests/execution/disposable.mjs) unchanged. The existing guard requires GITHUB_JOB=verify, rejects inherited PG and database URL overrides and checks a GitHub-hosted runner. The harness owns only dp_synthetic_3c0a and sets a catalog-only search path. Never redirect its cleanup to app tables.

For migration rehearsal prefer a second disposable PostgreSQL 17 service in the same verify job on a distinct loopback port. A companion guard must check the exact repository, job, runner, Actions markers, absence of inherited overrides and the second service's container and cluster identifiers. Verify loopback, database, user, cluster and version before writes. Derive the temporary migration target only after that check, scoped to the migration subprocess. Reject the original service, wrong port, missing identity or stale namespace. If a separate job is chosen instead, review and test a dedicated exact job allowlist without widening the old guard. Use synthetic fixtures, independent sessions, barriers with timeouts and fresh observers. Tear down the isolated service on every exit. No local or persistent databases.

| Case | Store assertion |
|---|---|
| 01 Normal | Ten sequential jobs alternating owners, four pages each. Exactly 40 distinct ordinals per job, 400 total, full coverage and no live lease. |
| 02 Foreign owner | Reads and commands for foreign keys match missing responses. Direct mixed-owner inserts fail FK checks. |
| 03 Claims | Two sessions race on one snapshot. Exactly one fence-1 winner. |
| 04 Duplicates | Same admission returns same job. Changed intent conflicts. Duplicate dispatch ID cannot attach elsewhere. Repeated delivery before and after completion adds nothing. |
| 05 Rollback | Raise after five inserts. Fresh reader sees zero effects, no coverage and revision zero. Retry reaches forty. |
| 06 Lost acknowledgment | Commit page zero, drop acknowledgment, expire A, B reads next_page 1 and ten effects, claims a higher fence and completes exactly forty. |
| 07 Stale fence | Expired A cannot renew or commit even before takeover. After B claims, A still cannot write. |
| 08 Revocation | Revoke after ten effects. Reject old and forged-generation writes. SQL harness retains running plus blocked authority. Store must pause, clear lease and keep ten. |
| 09 Cancel | Cancel after thirty effects. No final page, reclaims or manual resurrection. |
| 10 Exhaustion | Fail three times after first page. Verify due-time enforcement, ten preserved effects, no automatic fourth claim. Reference queued/failed maps to waiting/partial. Also test failed at zero progress. |

### Additional database races and release gates

- Race two request keys for one connection, the same key with conflicting scope, and partial recovery against new admission. Verify only one occupant. Repeat on independent owners to catch accidental global serialization.
- Insert wrong-connection selections, same-owner wrong-job pointers, duplicate open dispatches and invalid lease shapes. Force deferred FK evaluation at COMMIT. Verify entire graph rollback.
- Hold a lock past expiry and race renewal, reclaim and page commit. Inject expiry between effect insertion and final UPDATE. Require full rollback when the guard loses. Test exact millisecond equality, stale pre-renewal expiry and both orders of cancel versus finish.
- Race disconnect, account disable, reconnect, ordinary credential rotation and changed selection against commit. Verify no forged rebinding, no accidental generation advance on successful rotation and no owner deletion regression.
- Race receipt against claim, delayed receipt against a newer relay reservation and dispatch replacement against stale delivery. Simulate crash after admission before handoff, rejected delivery and orphaned accepted intent. Validate bounded recovery without confusing acceptance with execution.
- Race two writes of one revision, switch units, inject malformed cursor or missing ordinal and fail after coverage but before job update. Check no gaps, cross-scope reuse or early overall success. Test rollback on induced deadlock and uncertain commit reconciliation separately.
- Assert nonprivileged writer restrictions, synthetic canary redaction and cleanup after both success and failure. Compare schema built fresh and upgraded with existing identity, capture and story fixtures intact.

## 7. Review decisions and next slice

Owner review is required for paused-slot blocking, retry and relay ceilings, elapsed budgets, deletion integration, cursor sensitivity, deduplication retention, reconnect generation changes and scope equality. Engineering review must settle Prisma mapping of deferred cycles, restricted writer roles, relay port changes, safe Account index strategy and typed synthetic fixture isolation. PR timestamp choice, canonical real effect identities, remote permission freshness and independent ₹0 wake-up remain open.

**Recommended next milestone:** after approval, implement only the additive schema and disposable migration/constraint tests first. Require clean and upgrade replay, catalog assertions, ownership negatives and rollback evidence before store commands. Then implement guarded admission and leasing, page/recovery parity, and finally relay fault tests. No hosted provider decision is implied.

# 3C.0C.5 readiness review · January 2, 2027

**Recommendation — approve a synthetic admission slice after agreeing the input and authority boundaries below.** Follow with claim and renewal against the same data. No store command, provider choice or architecture change is approved by this review.

## Baseline and evidence

Local inspection found `feature/milestone-3b2a-workspace-shell` at `b8767d62d1990c96846d0b46dcc7b0939db3eb68`, “test: validate durable execution schema”. No tracked changes or staged files. Only the protected root duplicate was untracked before this report. Checked tracked architecture, migration and evidence paths and verified all 74 existing [manifest](../SHA256SUMS) entries against Git-normalized contents. This new review awaits inclusion at checkpoint.

The [schema session](../sessions/2027-01-02-execution-schema.md) correctly described pending CI when written. The owner-supplied and previously verified [Foundation run 53303816447](https://github.com/shubhamrawat090/devpulse/actions/runs/53303816447) subsequently passed both disposable PostgreSQL steps. No fresh GitHub access or database tests here. The [workflow](../../.github/workflows/ci.yml) runs the [reference contract](../../tests/execution/contract.mjs) and [schema suite](../../tests/execution/schema.mjs) sequentially. The latter checks catalog parity, upgrade, negative constraints and erasure SQL. Neither executes a new store. The [fake](../../tests/execution/synthetic.ts) mutates synchronously and cannot prove contention safety.

## Scope and implementation choice

[PRD R1, R2 and R10](../../docs/PRD.md) and [AD01, AD02, AD07 and AD08](../../docs/decision-log.md) require selected private access, durable browser-independent progress, isolation, credential separation and ₹0 recurring owner cost. [Hosted Cloudflare execution remains deferred](2027-01-02-cloudflare-hosted-deferral.md). AI stays disabled. The [roadmap](../../docs/roadmap.md) describes product goals. The [durable design](../../docs/architecture/durable-execution-design.md) and [PostgreSQL design §7](../../docs/architecture/postgres-execution-store-design.md) propose admission and leasing before pages, recovery and relay. The split below is for review. No route, actual selection change, import, network, scheduled worker or hosted trial.

1. **First reviewable unit** — trusted fixture plan, canonicalization, lossless projection, admit and owner-scoped inspect. Queue only. Pre-existing synthetic selections. Roll back on mismatch. Do not expose a partial implementation as a complete store.
2. **Second unit within 3C.0C.5** — internal resolve, guarded claim, expired takeover and renew after expiry-budget semantics are approved. No page effects. Keep dispatch consumption atomic with claim.
3. **Later** — page/coverage, defer, cancel, authorization lifecycle, explicit recovery, versioned relay and provider tests. Block real writes until deletion, invalidation, role restrictions and fresh grant verification are integrated.

Use existing pg with bound values and a single pinned client per transaction for the disposable prototype. Use fixed schema-qualified SQL, explicit locks, checked row counts, RETURNING and bounded timeouts. Prisma interactive transactions with parameterized raw SQL could preserve the same protocol on one connection. Ordinary nested writes alone do not specify the ordered locks, DB clock or deferred cyclic inserts. Reviewed fixed-search-path PostgreSQL routines with EXECUTE-only roles could enforce the boundary against alternate writers later. They require separate migration and privilege review. The disposable postgres owner proves no privilege isolation.

## Contract gaps to close before coding

- [ExecutionStore](../../src/modules/synchronization/execution.ts) lines 59–75 and [module notes](../../src/modules/synchronization/README.md) assume trusted inputs. Propose a separate narrow port with admit(PreparedAdmission) and inspect(JobRef), returning existing Outcome and Job types. Keep the fake intact. Bind owner to a trusted context. Accept a validated request UUID and stable intent. Resolve a deep-copied, immutable plan containing kind, requested interval policy, frozen half-open UTC interval, principal, selection IDs and repository/installation bindings, ordered required flags, ordinals, activity kind and partition keys. Start with exactly one required fixture unit, ordinal zero. Reject duplicate or empty plans, unsupported kinds, malformed UUIDs and out-of-range fields before mutation. Generate job, unit, dispatch and holder UUIDs internally.
- [verifySession](../../src/server/identity/actor.ts) checks user eligibility and a GitHub link. It supplies no repository grant. Use a trusted proof resolver outside SQL, synthetic only here. Bind proof to owner, account row, stable subject, connection, generation, precise selection bindings, individual access, installation, organization and DevPulse consent, plus validity interval. Recheck under locks including proof expiry at the decision point. A verified_at timestamp alone has no freshness policy. Unknown, denied or stale proof blocks work. Authenticate internal delivery independently. Never derive authority from Wake, a numeric generation, or a browser. No credentials in fixtures.
- Proposed canonical v1 uses domain-separated UTF-8 JSON arrays of fixed-position primitives, canonical lowercase UUIDs, explicit nulls, bounded ASCII fixture labels, decimal integer strings and ordered unit tuples. Reject ambiguous encodings. Use distinct SHA-256 byte digests for stable scope and request intent. Scope covers principal, connection, selected bindings and partition plan. Intent covers scope, operation and requested interval or stable policy identifier. Compare admitted_generation separately. Exclude generated IDs, proof times, delivery state and generated cutoff. Persist the first resolved window and reuse on replay. Never silently recompute today's cutoff. Require test vectors. This synthetic digest offers no secrecy for private values.
- [Schema](../../prisma/schema.prisma) and [migration](../../prisma/migrations/20270102000000_synthetic_execution_schema/migration.sql) enforce at most one unfinished job including paused. Check the scoped key before occupancy. Match the original generation and fingerprint, return the same job's current projection without reopening it. Changed intent conflicts. A different key cannot displace an occupant. Partial and failed release the slot. Disable pruning. Selection mutations must lock connection first and advance generation. Separate review needed for the eventual atomic selection plus admission path.
- Read int8 as decimal text or bigint, never through Number or JSON numeric aggregation. Check signed 64-bit range and increments. Convert only safe bounded nextPage and epoch milliseconds to numbers. Preserve bytes as 32 bytes. Reject invalid dates, infinity and fractional milliseconds at input. Use [database time](https://www.postgresql.org/docs/17/functions-datetime.html) sampled once after lock waits for each final guard. Compare stored timestamptz(3) against actual clock_timestamp(), truncate new expiry to milliseconds, return stored value. Equality means expired. Never extend from client time. Same-millisecond renewal that cannot advance must refuse without mutation.
- [Custody](../../src/server/identity/custody.ts) clears credentials on disconnect and temporarily during refresh. credentialEpoch is independent of auth_generation. No atomic sync invalidation exists. Before real use lock User, Account and connection, invalidate grants and generation, fence jobs, pause and retire wakes with credential clearing before remote revocation. Reconnect requires new proof and cannot restart work automatically. Account FK restricts existing User cascade. For erasure block admissions under parent locks, fence, purge coverage/effects, units/dispatches, jobs, selections and connection in one transaction with deferred pointers, then follow [existing story/user cleanup](../../tests/identity.database.ts). Roll back as a unit. Test both race orders. Do not retrofit identity in this slice.

## Readiness matrix

Use short [READ COMMITTED](https://www.postgresql.org/docs/17/transaction-iso.html) operations. [Lock order](https://www.postgresql.org/docs/17/explicit-locking.html) is User → Account → connection → selections sorted by ID → job → dispatch → units sorted by ID → effects/coverage sorted by key. P means shared locks on eligible User, Account, active connection and verified selections plus proof checks above. X replaces the connection lock with FOR UPDATE from the start. J, D, U indicate FOR UPDATE in that order unless specified. Never upgrade out of order. Pre-read hints confer no authority. Position means all scoped IDs, generation, fence, both revisions, active unit and dispatch. Live adds running, exact holder and prior expiry strictly in future. Return success only after commit.

| Existing method and result | Proposed transaction, authority and locks | Refusal or failure and required test |
|---|---|---|
| admit(Admission) → Job | Replace input as above. X then scoped key lookup in a fresh statement. Lock existing J on replay. Insert queued J with zero fence/revision, required units and pending D #1 due now using preallocated pointers. Validate complete graph before commit. | Missing foreign, blocked proof, conflict changed/busy. Race identical and different requests, deferred FK failure and lost response. |
| inspect(JobRef) → Job | One owner-bound joined snapshot through both current pointers, scoped by owner, connection and job. No write locks. Allow authorized historical status even if paused. | Foreign equals missing. Test concurrent transition gives one consistent snapshot, no internal hashes or credentials. |
| resolve(dispatchId) → Position | Internal authenticated lookup only. One snapshot through globally unique dispatch and exact current job pointer. Recheck authority at claim. | Missing unknown or replaced ID. Test stale wake and consumed pointer for takeover. |
| acknowledge(dispatchId) → Job | Defer. Replace ID-only write with reserve and recordReceipt(reservation, result). Dispatch-only SKIP LOCKED reservation increments version and sends. Commit before send. Separate D update checks ID, version, holder, exact live expiry and open state. Read Job separately if required. | Stale or consumed receipt changes nothing. Test late acceptance after replacement and unknown result preserving acceptance. |
| claim(Position) → Lease | P J D U, match position, due and retry floor, deadline and budget. Queued/waiting need open D. Expired running needs consumed D. Increment takeover count on expiry, raise fence, fresh holder, proposed 60s expiry. Consume D and clear relay atomically. | blocked, stale, not-due or invalid-state. Race two claimants, future due and takeover. |
| renew(Lease) → Lease | P J then shared D/U. Match live position and deadline. Advance expiry strictly, keep fence. | stale on old expiry or lost lease. Test equality, competing renewals and lock wait. |
| commitPage(Lease, Page) → Job | X J D U then ordered effects/coverage. Validate live lease, checkpoint, ordinals and coverage. Advance revisions with final live guard. | invalid-page or stale. Inject partial write, expiry and lost acknowledgment. |
| defer(Lease, delay) → Job | P J D U, live guard, persist retry floor and failures, release lease, replace wake or stop partial/failed. | stale or invalid-state. Test expired writer, third failure with/without progress. |
| cancel(JobRef) → Job | Authenticated owner, shared parents then J D. No upstream grant needed. Fence, clear lease and retire wake together. | missing or invalid-state. Race completion, reject terminal reopen. |
| recover(Position, bigint) → Job | Replace bare generation with verified proof. X J D U. Compare old position separately from current generation. Require identical scope, free slot, floor and recoverable state. Preserve progress, increment fence/round, requeue fresh D. | blocked, stale, conflict or not-due. Race new admission and changed principal. |

### Shared error contract

Use [SQLSTATE](https://www.postgresql.org/docs/17/errcodes-appendix.html) and allowlisted constraint names internally. A zero-row guarded write rolls back all changes. Never infer authorization from a collision. After 23505 on sync_job_request_key or sync_job_one_unfinished roll back and re-read under the same ownership and grant checks. Return replay only for matching intent, conflict for a competing occupant. Unexpected uniqueness, 23503 including deferred COMMIT failure, 23514, 23502 and 22003 are invariant failures. Return rolled-back only when rollback is known. Never expose SQL, parameters, account identifiers or raw driver errors.

Retry 40001 or 40P01 at most three total attempts after confirmed rollback with bounded jitter and fresh proofs. Stop on lock timeout 55P03 or statement cancellation 57014. Preserve original and cleanup errors internally. For connection loss during commit propose a separate indeterminate result outside existing Refusal. Reconcile on the primary by scoped request key and fingerprint, or exact lease and position for workers. No blind retry or continued execution. Missing confirmation remains unknown. Decide how malformed admission and budget exhaustion are surfaced before adding public outcomes.

## Disposable PostgreSQL test plan

Use the existing [guard](../../tests/execution/guard.mjs) and [disposable wrapper](../../tests/execution/disposable.mjs) unchanged. Run a separate sequential Node test after schema.mjs so the shared harness namespace is free. In the verified callback create a fresh fixed schema with collision refusal, no public fallback. Replay checked-in migration SQL there using the same sequence as the schema suite. Qualify queries on both clients, seed only deterministic synthetic identities, connections and grants. Leave isolated schema disposal to service teardown. Never mutate public, the upgrade schema or harness tables. No local database URL.

Use both independently verified clients. A pauses at a test-only SQL boundary after taking the contested lock. Start B, then have A poll [pg_blocking_pids](https://www.postgresql.org/docs/17/functions-info.html) for B's backend PID until A is confirmed blocking B. Bound the barrier below the existing three-second lock timeout. Release A by commit or rollback in finally, await both, and verify from fresh transactions on the other session. Fail on timeout. Do not use sleep ordering, Promise.all alone, an unguarded third connection or a worker-supplied clock.

| Gate | Interleaving and required observation |
|---|---|
| A1 | Same connection/key/intent twice. One graph, same IDs and cutoff. Roll back A and B becomes sole creator. Retry after discarded return gives same graph. |
| A2 | Same key changed interval or partition, and different keys same connection. Exactly one winner and one conflict. Paused blocks. Terminal replay preserves current state. |
| A3 | Hold owner A while B with independent parents and same request key completes. Foreign owner, wrong subject, disabled/unverified user, stale generation, expired proof, deselection and denied grant leave no new rows. |
| A4 | Hold generation change first, then admission, and reverse. Recheck after waiting. Inject failure after job, after unit and at deferred commit. No orphan or occupied key. Retry cleanly. |
| A5 | Verify exact values above 2^53, int8 bounds, invalid dates, canonical equivalence and intent differences. Unknown commit never reports rollback. Inspect joins never mix owners or pointers. |
| L1 | Two identical claims wait on J. Exactly one fence-1 holder and consumed dispatch. Repeat after DB expiry for one higher fence. Reject stale snapshots, replaced dispatch, early retry and closed round. |
| L2 | Race renewal with renewal, expiry takeover and generation invalidation in both orders. Assert exact prior expiry and unchanged renewal fence. Hold lock past DB expiry and reject stale renewal. Test exact equality separately with fixed SQL operands. |
| L3 | Exhaust no-progress budget without granting a lease. Roll back between job update and dispatch consumption. Confirm reservation and lease remain unchanged. |

**Approval gates.** Agree the prepared input, v1 canonical fields, synthetic proof validity, fixture round deadline and indeterminate result for A. Before L agree lease duration, elapsed and takeover ceilings, atomic exhaustion disposition and renewal refusal semantics. Relay retry policy, real grant freshness, reconnect, erasure integration, restricted roles and independent ₹0 wake-up remain later gates. No production readiness claim.

## Proposed Codex task for approval

> Implement only 3C.0C.5 admission and inspection (A1–A5) following this review and the approved fixture choices. Stop for missing policy decisions. Check branch and HEAD against the reviewed baseline and preserve all existing work, including this report. Never access the protected root duplicate. Read AGENTS.md, both execution designs, the schema, migration, identity boundary, contracts and disposable tests.
>
> Proposed new files are `src/modules/synchronization/admission.ts` for the narrow typed boundary and canonicalization, `src/server/synchronization/admission.ts` for the injected parameterized pg adapter, `tests/execution/admission.test.ts` for pure vectors and `tests/execution/admission.mjs` for guarded PostgreSQL tests. Keep imports compatible with Node 26 type stripping and existing TypeScript settings. Update only the synthetic CI step in `.github/workflows/ci.yml`, synchronization README and required dated session, lifecycle, evidence plan and checksum records. Preserve execution.ts, fake, reference harness, guards, schema and migrations. No dependencies, route, runtime wiring, credentials, external requests, AI, hosting or paid services.
>
> Implement prepared immutable fixture admission with a trusted context and proof resolver, never browser authority. Follow X lock order, scoped replay before busy check, preallocated cyclic graph and one transaction per attempt above. Inspect via one scoped join. Use bounded retries, indeterminate commit reconciliation and sanitized failures. Test A1–A5 with independent sessions and bounded barriers. No claim, renewal, delivery, recovery, deletion integration or page processing.
>
> Run the local commands below. Append the CI-only command after the existing schema test under the unchanged guarded step. Never execute it locally. Preserve existing checks. Require passing local checks, reviewed diff and subsequent green disposable migration, reference, schema and admission tests before closing. Until authorized CI runs, mark database tests NOT RUN. Report changed paths, evidence, commands, failures and open gates. Do not stage, commit or push.

Local checks

```sh
npm test -- tests/execution/admission.test.ts tests/execution/contract.test.ts
npm test
npm run typecheck -- --incremental false
npm run lint
node --check tests/execution/admission.mjs
node --test tests/execution/guard.mjs
git diff --check
```

CI only, within the existing verified disposable PostgreSQL step

```sh
node --test tests/execution/admission.mjs
```

Review provenance — owner brief, local Git and file inspection, prior CI evidence and PostgreSQL 17 documentation on January 2, 2027. Model, effort and token counters — Not available in source records. No implementation or database operation performed.

## Technical Review Outcome — January 2, 2027

The owner supplied this summary of the ChatGPT technical review. The owner accepted the proposed two-slice structure. No 3C.0C.5 implementation has been approved or started.

1. First prepare the immutable synthetic admission plan, trusted synthetic proof and canonical fingerprints. Admit jobs atomically and restrict inspection to the owner.
2. Then resolve dispatches, guard claims, take over expired leases and renew live leases.

### Proposals awaiting explicit approval

1. Exact immutable fixture-plan fields and fixed interval semantics.
2. Trusted synthetic proof contract, expiry and generation binding.
3. Canonical v1 encoding and idempotent replay behavior.
4. Reconciliation when the outcome of database COMMIT is unknown.
5. Fixture round deadline.
6. Lease duration and expiry budget for the second slice.

These remain open policy questions. No architecture decision changed.

### ChatGPT recommendations

Use independent PostgreSQL sessions and bounded deterministic barriers for races. Avoid sleep-based ordering. Where appropriate, use `pg_blocking_pids()` to verify the expected lock wait. Preserve the disposable database guard and reuse existing connection management to avoid creating a second application pool. Keep real GitHub credentials, real repositories and production data out of all synthetic tests.

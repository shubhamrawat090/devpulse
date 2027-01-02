# 3C.0C.4 · Additive execution schema

January 2, 2027 · Owner brief and local review at `143edd4100d072797935090522c6a41cffa775b3` plus uncommitted [schema design](../../docs/architecture/postgres-execution-store-design.md) and [synthetic contracts](../../src/modules/synchronization/execution.ts). Codex engineering record for [R1, R2, R10](../../docs/PRD.md) and [AD02, AD07, AD08](../../docs/decision-log.md). Model, effort and token counters — Not available in source records.

## Decisions before migration

- **Erasure gate.** The [identity migration](../../prisma/migrations/20261231000000_identity_and_private_sources/migration.sql) cascades User deletion to Account. [Existing cleanup](../../tests/identity.database.ts) removes stories before users. There is no integrated sync erasure path. Restrict Account deletion while a connection exists. Leave the existing identity path unchanged for users without sync rows. No sync admissions in the app until a reviewed erasure integration exists.
- **Deletion rehearsal only.** In a single transaction lock User then Account then connection exclusively. Disable the user, disconnect and advance sync generation, invalidate leases by raising fences, retire dispatches and hold locks until deletion commits. Future admission must take compatible parent locks and recheck eligibility. Delete coverage and effects, units and dispatches, jobs, selections and connection before existing story and User cleanup. Defer only job pointer checks. Rollback restores everything. A waiting FK insertion must fail after parent deletion. Ordinary [disconnect](../../src/server/identity/custody.ts) retains identity and history. Future sync invalidation must accompany credential clearing before remote revocation. Refresh alone changes credentialEpoch independently.
- **Cycles.** Represent required job pointers and child membership as distinct named Prisma relations. Preallocate IDs. SQL owns initially deferred NO ACTION pointer constraints, immediate restrictive child FKs, CHECKs and partial indexes. Generated SQL alone cannot encode timing. Require catalog tests for every future rebuild.
- **Relay.** A future relay must reserve a dispatch under a holder and monotonically increasing version with database expiry. Condition acknowledgment on all three plus dispatch ID and open state. A late receipt cannot regress a consumed or superseded row. The fake's ID-only acknowledgment does not authorize this. No relay here.
- **Scope.** Synthetic units only. No selection backfill, runtime, provider, real activity, credential columns or new infrastructure. Existing app paths never issue sync writes. This is not a database privilege boundary against a table owner.

## Migration review

The [Prisma schema](../../prisma/schema.prisma) adds connection, selection, job, unit, dispatch, effect and coverage models. The [migration](../../prisma/migrations/20270102000000_synthetic_execution_schema/migration.sql) uses an offline Prisma schema diff plus reviewed SQL in one transaction. Create empty tables, normal indexes including Account(userId, id, accountId), then ten composite FKs, row checks and five partial indexes. These limit unfinished jobs (including paused), selected installations per repository and open dispatches, and support due and expired scans. There is no historical migration edit or data rewrite.

Prisma 7.10.1 initially rejected the one-to-one mapping (P1012). A second explicit unique key on the referencing triple satisfies the validator while the single account row uniqueness rule remains stronger. This costs an extra index. Both job pointer FKs defer until commit with NO ACTION on delete and RESTRICT on update. The reverse child FKs stay immediate. Future writes must use a transaction with preallocated IDs. Schema-only regeneration or db push cannot substitute for the SQL.

The Account index can block writes during construction. The five-second lock timeout bounds lock acquisition only. Review size and a maintenance window before any persistent migration. On failure inspect actual catalog and migration history before any retry. Roll back an open failed transaction. After commit leave unused tables in place, keep writers off and review a forward repair. No destructive down migration or automatic history repair.

## Validation record

Local shell and file inspection covered schema comparison, SQL review, fixture design and CI isolation. Installed Prisma validate and generate passed after the mapping correction. Offline migrate diff compared HEAD and working schemas without a database. npm test passed 111/111 across eight files. Typecheck with incremental output disabled and lint passed. Node syntax check of the new suite, three existing guard tests and YAML parsing passed.

**PostgreSQL 17 — NOT RUN.** Only the GitHub-hosted [Foundation verify job](../../.github/workflows/ci.yml) is authorized. No workflow was triggered. Existing migration deploy, database checks, identity/capture tests and synthetic harness remain in place. The [schema suite](../../tests/execution/schema.mjs) runs sequentially after the harness under its unchanged runner, service and cluster checks. No migration URL is inherited.

| Pending CI gate | Evidence required |
|---|---|
| Clean installation | Completed Prisma migration record in public and expected seven tables, keys, actions, timing, checks and index predicates from the catalog. |
| Upgrade and reproducibility | Replay the three historical SQL files in a fresh schema, seed two synthetic identities, resource, note and story, then apply the checked-in migration. Compare legacy snapshots, zero enrollment, catalog parity and capture history. |
| Integrity | Reject mixed ownership, cross-job pointers at commit, invalid leases, duplicate active rows, malformed synthetic progress, effects and coverage. Check restored pointers after rollback. |
| Erasure | Reject direct deletion, check parent lock exclusion from a second session, rehearse rollback and disconnect, then purge without orphans or loss of the other owner. |

The upgrade uses a separate schema on the existing approved service instead of adding a second service. Creation fails on collision, the search path excludes public and service disposal removes the schema. This exercises SQL replay, not a second Prisma deployment or physical upgrade. No production lock timing, role isolation, runtime races or live erasure integration verified. Require passing CI and review of these gates before implementing admission or leasing. No commit or PR for this work.

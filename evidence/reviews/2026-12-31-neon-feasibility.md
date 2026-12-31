# DevPulse Milestone 2A — Neon Free PostgreSQL feasibility

Review date and source access date: December 31, 2026. Repository: shubhamrawat090/devpulse, main, 2a79bc3890671beffb708b1553588c2b3dc2b235. Scope: [architecture](../../docs/architecture/architecture.md) AD07 database evaluation and AD06 deletion safeguards. No vendor approval or decision change.

## 1. Executive summary

**Documented capability.** A small, intermittent demo could fit Free. Synchronization frequency and backup traffic can consume the allowance even with few users. Exhaustion can take the database offline for the rest of the billing period.

**Observed locally.** The [console](https://console.neon.tech/) offered login. No authenticated account or isolated Neon connection was available. No project, region, billing arrangement or API key was created. The ignored local environment targets a different database, which was left alone. The only initial working-tree entry was the unrelated root decision log.

## 2. Verdict — CONDITIONAL

Continue with an isolated synthetic trial. Technical fit is plausible from configuration review. Live compatibility, performance, recovery, data handling and sustained ₹0 operation remain unproven. No real private data or production use is cleared.

## 3. Official Free-plan limits and source links

Documentation findings from [pricing](https://neon.com/pricing) and the [plan comparison, limits and FAQs](https://neon.com/docs/introduction/plans). Account-specific entitlements could not be inspected.

| Resource | Free allowance | Operational consequence |
| --- | --- | --- |
| Subscription | $0/month, no payment card required | Stay on Free without a card or paid fallback. |
| Capacity | 100 projects per account, 10 branches per project, including at most 3 roots | Snapshot restoration consumes a root slot. These limits do not reset monthly. |
| Compute | 100 CU-hours per project per billing month, autoscaling up to 2 CU (about 8 GB RAM), 3 read replicas per project | Budget all active computes together. Idle suspension after 5 minutes is mandatory. |
| PostgreSQL | 1 GB/project, 20 GB total across projects | Neon describes branch-level enforcement at 1 GB. Space-growing writes and index creation can fail on that branch. Other branches are unaffected by that branch cap. Reads may continue. Reclaim space and verify headroom. No monthly storage reset. |
| Public outbound data | 5 GB/project/month shared across PostgreSQL, object storage and functions | Count results and exports. Other projects' unused allowances cannot rescue this project. |
| Recovery | Up to 6 hours of history, limited to 1 GB of changes, one manual snapshot | Heavy changes can shorten recovery coverage. No independent off-site copy. |
| Observability | 1 day of monitoring, community support | No Free metrics/log export or spending notifications. Record usage separately without sensitive data. |

**Exhaustion.** Either compute or public transfer exhaustion suspends project compute. PostgreSQL connections including logical dumps can fail with SQLSTATE 53000. Transfer exhaustion also yields HTTP 402 on affected HTTP services. Without upgrading, wait for the next billing period. Normal database-backed operation cannot continue. Reconnecting does not reset quotas. Free documentation describes restriction rather than automatic overage billing. Recheck terms and plan before signup and each release.

## 4. Region evaluation

[Neon regions](https://neon.com/docs/introduction/regions) lists AWS Northern Virginia, Ohio, Oregon, Frankfurt, London, Singapore, Sydney and São Paulo. Azure regions are deprecated for new projects. No India region is listed.

**Recommendation.** Try Singapore (`aws-ap-southeast-1`) first for India, subject to console availability and transfer review. No region selected. Compare India-to-app response times and app-to-database round trips from prospective hosting regions. Each sequential query can multiply the second cost. Compare warm, resumed and multi-query requests before choosing placement. A local laptop cannot represent the future host.

## 5. Prisma 7 and Neon compatibility

**Repository inspection.** Prisma CLI, client and @prisma/adapter-pg are 7.10.1 with pg 8.23.1. The PostgreSQL schema uses prisma-client-js. [Prisma 7 PgBouncer guidance](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/databases-connections/pgbouncer) and [Neon pooling](https://neon.com/docs/connect/connection-pooling) support this split in principle.

- Runtime: DATABASE_URL should use the pooled endpoint. In src/server/database.ts each createDatabase call creates a PrismaPg pool with max 3 and a 10,000 ms connection timeout. Reuse one client in the trial. Multiple processes or repeated factories multiply connections. The timeout does not bound entire queries or guarantee reconnects.
- Administration: use the direct DIRECT_URL for migrations and dumps. prisma.config.ts loads dotenv, skips the URL for generation and requests migration mode otherwise. src/server/env.ts falls back to DATABASE_URL when DIRECT_URL is blank. Verify both endpoints identify the same isolated branch and database before running anything. The existing fallback cannot enforce this.
- Neon requires TLS. Local remote-URL validation accepts require, verify-ca or verify-full. Prefer verify-full with trusted roots and channel binding where supported. Confirm actual pg certificate and hostname checks in the trial. Never disable verification to fix a failure.
- Transaction pooling supports up to 10,000 clients. Backend slots are smaller. Direct max_connections examples are 112 at 0.25 CU (about 105 usable) and 901 at 2 CU. Check actual limits. Avoid relying on session SET, cross-transaction temporary tables, LISTEN or session advisory locks through the pooler. Keep transaction state local and short.

No incompatibility was established by inspection. Neither the driver handshake nor migration behavior was exercised.

## 6. Direct and pooled connection test results

**Preflight only.** Git confirms .env is ignored and untracked by Git. A masked check found a non-Neon runtime target, no direct target and no Neon environment configuration. No usable CLI session was found. No credential values were recorded.

| Path | Attempts | Result |
| --- | ---: | --- |
| Direct administration | 0 | Blocked before connecting |
| Pooled application | 0 | Blocked before connecting |

**Owner setup for a follow-up trial.** Sign in or register in the Neon Console. Verify a Free organization at $0 with no billing commitment. Stop on a payment prompt. Create exactly one project named `devpulse-feasibility-20261231`, preferably in Singapore, with an isolated test branch and database. Keep existing personal and production databases separate. Use only synthetic Foundation data. Preserve unrelated settings and arrange the two endpoint values privately in the ignored local .env only. Check for shell overrides and verify target identity without printing values. Never send credentials in chat. No API key is needed.

## 7. Migration and smoke-test results

**Not executed.** The authenticated trial prerequisite was missing. No generation, migration or smoke check was attempted against the local substitute. Prior local PostgreSQL work provides no Neon result.

| Future command, in order | Required evidence |
| --- | --- |
| `npm run db:generate` | Prisma Client generated with the pinned dependencies |
| `npm run db:migrate` | prisma migrate deploy applies the unchanged Foundation migration directly to the verified disposable target |
| `npm run db:check` | Pooled lookup finds Foundation ID 1 and disconnects cleanly |

Capture exit status and sanitized outcome only. Suppress raw endpoint and error output.

## 8. Latency and reconnection observations

**Measured samples: 0 in every category.** Initial, warm, concurrent and post-idle latency are unavailable. Reconnection was not attempted. Region and success rates are unknown.

[Scale to zero](https://neon.com/docs/introduction/scale-to-zero) describes automatic wake-up on demand, typically taking hundreds of milliseconds. [Connection latency](https://neon.com/docs/connect/connection-latency) is also affected by networking and connection setup. A resumed compute may have cold caches. A stale connection can fail. Consider bounded retries with backoff for transient idempotent reads only. Do not replay uncertain writes or retry quota suspension in a loop.

**Proposed method, not results.** Agree latency and failure criteria before testing. From one recorded client location, use a monotonic timer around the first Foundation lookup on a new pooled client, then 10 sequential identical reads and two batches of 3 simultaneous reads sharing that client. Record individual durations in ms, batch elapsed time, failures and sample counts. Distinguish initial connection from confirmed cold start. Stop all traffic for over 5 minutes, confirm idle suspension in the console, then repeat one read and a second warm read. Record first-attempt success separately from any fresh-client recovery. Disconnect afterwards. Do not infer production capacity from this sample.

## 9. Backup and recovery findings

**Observed.** Neither pg_dump nor pg_restore was on PATH. There was no isolated source or destination. Export creation, archive readability, actual restore and native point-in-time recovery were all **not tested**. No backup artifact exists from this review.

**Documented and recommended.** Native history and the single snapshot in section 3 are useful for recent mistakes but share provider and account risks. Follow [Neon's direct export guidance](https://neon.com/docs/import/migrate-from-neon). Use compatible PostgreSQL tools, a direct connection supplied privately from the ignored environment and a custom-format pg_dump on encrypted storage outside production, Git and GitHub. Never pass secrets in command arguments. Check pg_restore --list on the secured archive. This checks the catalog only.

For AD07, before January 26, 2027, rehearse a manual restoration into a separate empty disposable target with verified quota headroom. Avoid overwriting the source or relying on a clone already containing the marker. Use pg_restore with exit-on-error, verify migration history, schema and Foundation ID 1, reconcile deletions before reopening access and record elapsed time, data loss window and cleanup. Keep encrypted exports and keys separately controlled. Confirm a ₹0 backup schedule independent of the owner's computer.

## 10. Privacy, terms and security findings

**Official provisions reviewed, not legal advice.**

- The [Neon schedule](https://neon.com/platform-terms) dated October 14, 2026 supplements the [Databricks MCSA](https://www.databricks.com/legal/mcsa). Self-service plans renew monthly, with fees tied to the selected plan and automatic card charging for amounts due. The SLA is Scale-only. Cardholder data is prohibited. Review the terms shown at signup and any subsequent changes.
- The MCSA incorporates the [DPA](https://www.databricks.com/legal/dpa). Neon modifies audit rights, including use of reports. The DPA covers processor instructions, subprocessors and restricted transfer mechanisms including standard contractual clauses where applicable. Confirm applicability to the actual Free account and relevant jurisdictions.
- Singapore would put the selected database outside India. [Subprocessors](https://www.databricks.com/legal/databricks-subprocessors) include US-based AWS with customer-selected region. The Neon schedule additionally names US-based Grafana Labs for infrastructure. The [privacy notice](https://neon.com/privacy-policy) covers provider processing including international transfers and purpose-dependent retention. Region choice alone cannot establish exclusive regional processing of support, telemetry or account data.
- DPA §9 assigns backup responsibility to the customer and provides deletion controls. Following termination or expiry, it provides for deletion or assistance within 30 days after written request. This does not establish immediate erasure of all copies on row deletion. Confirm history, snapshot, log and export expiry and deletion handling separately.
- [Neon security](https://neon.com/security) reports AES-256 at rest, SOC 2 Type II audits and ISO 27001/27701 certifications. The [control matrix](https://neon.com/docs/security/security-overview) confirms mandatory TLS, MFA and project permissions. Free lacks protected branches, IP allowlisting and private networking. Provider certifications do not establish DevPulse compliance.

**Assessment.** Potentially suitable for minimized metadata and private notes after owner review. Repository names, commit text, identities and notes can reveal employer information. Restrict access, require MFA, minimize fields, avoid sensitive logs, verify account separation and deletion, and review organization permissions, notices and cross-border obligations before admitting private content.

## 11. Cost and quota assessment

**Illustrative assumptions, no measured workload.** Sum active hours × average CU for each compute, including idle tails. At 0.25 CU, 100 CU-hours buys 400 active hours. Over 30 days, 2 active hours/day uses 15 CU-hours, 8 uses 60 and continuous activity uses 180. At 2 CU only 50 hours fit. Frequent polling can prevent suspension even when no activity is imported. An isolated short wake every 15 minutes with a five-minute tail alone represents about 240 active hours or 60 CU-hours/month at 0.25 CU.

For illustration, 20 users × 50 new rows/day × 30 days × 2 KB gives 60 MB/month before indexes, notes, initial backfills, updates and dead tuples. At 20 users × 100 reads/day × 30 days × 25 KB outbound, results use about 1.5 GB/month. Four exports sending 0.5 GB each add 2 GB. Daily exports at that size alone would consume 15 GB. Measure actual on-wire bytes and reserve capacity before dumps.

**Recommendation.** A short demo appears plausible. A small pilot depends on actual duty cycle, data retention and egress. Inspect console usage daily and before demos, record aggregate trends beyond the one-day window, forecast remaining allowance and defer nonessential imports before hitting limits. Allow for cold first requests. Never upgrade automatically. Database pricing alone cannot prove ₹0 for the full service.

## 12. Technical limitations and risks

- Unverified TLS behavior, direct URL fallback and pool multiplication can produce failures or wrong-target migrations.
- Idle wake-ups and cross-region round trips may dominate first requests. Persistent polling can exhaust compute.
- Quota suspension can simultaneously block user access, synchronization and emergency exports. Short history cannot cover late discoveries.
- No live load, private-data isolation, off-site recovery, hosting or browser-independent execution evidence was produced here.

## 13. Outstanding owner decisions

Confirm account terms and billing controls, permitted data and regions, expected pilot volume, acceptable downtime and latency, backup destination, key custody, frequency, retention, deletion reconciliation and recovery time and data-loss objectives. Decide whether Free's public endpoint and absence of an SLA are acceptable.

## 14. Recommendation — keep Neon Free conditional

Proceed only to the isolated Neon trial after review and owner setup. If hard limits, terms or recovery requirements cannot be met at ₹0, evaluate the approved fallback candidate Supabase Free separately. No provider selection, paid upgrade, deployment or Milestone 2B work is implied.

## 15. Exact evidence still needed before production use

1. Redacted account confirmation of Free, no paid commitment, available quotas, isolated target, PostgreSQL version and selected region.
2. Direct and pooled TLS verification, successful generation, direct migration and pooled Foundation smoke results tied to the tested revision.
3. Raw sanitized timing samples and failure counts from section 8, confirmed suspension and reconnect, and representative application-region measurements against pre-agreed criteria.
4. Representative import, idle, pilot and backup usage measurements with monthly projections, remaining headroom and a tested response to quota pressure.
5. Encrypted export, readable archive, isolated restoration and deletion reconciliation evidence with recovery times and off-site custody documented.
6. Owner review of processing terms, subprocessor locations and retention, successful account isolation tests before private imports, and separate evidence for browser-independent execution, hosting eligibility and whole-service ₹0 feasibility.

## 16. Practical validation — December 31, 2026

**Updated assessment: CONDITIONAL.** Direct migration and pooled reads succeeded on the owner-provided Singapore target. Sections 1–15 preserve the earlier research and preflight. Their zero samples and access blocker describe that earlier attempt. This section supersedes those test results only.

### Target safeguards and executed checks

The owner identified the isolated feasibility project and its branch named production. Both configured hosts matched the exact supplied endpoint and Singapore region, with separate pooled runtime and direct migration addresses. The project and branch labels are owner-provided. Console metadata and billing were not independently visible.

- Parsed the local environment privately. Each URL was defined once, required TLS, and matched the expected role and database. The resolved pg settings and application URL selection agreed with the expected targets. No conflicting shell or dotenv settings were detected.
- Git ignore checks passed for both local environment paths. Neither is tracked. The backup environment file was never opened. No environment files changed.
- Baseline matched the revision above. The only migration present was `20261230000000_foundation`. Node 26.13.1 ran the checks on the local Windows workstation.

| Executed step | Observed result |
| --- | --- |
| `npm run db:generate` | Exit 0, Prisma Client generated |
| Direct read-only inspection | PostgreSQL 18.7, encrypted session, current database and role matched. Zero public or other non-system tables. No application views, materialized views, foreign tables or sequences detected. |
| `npm run db:migrate` | Exit 0 via DIRECT_URL. Applied the existing Foundation migration to the empty target. |
| Direct read-only verification | Exactly two public tables, Foundation and _prisma_migrations. One matching history entry, finished, one step, no rollback. |
| `npm run db:check` | Exit 0 via pooled DATABASE_URL. Existing Foundation ID 1 lookup succeeded. |

### Read-only measurements

Timed the existing Prisma client's Foundation marker lookup with performance.now() on the workstation. One new client with a maximum pool size of three served the first 17 calls. Durations below are end-to-end milliseconds, excluding process startup and final disconnect. The first lookup includes connection setup after the smoke check.

| Phase | Calls | Individual observations (ms) | Batch wall time (ms) | Failures |
| --- | ---: | --- | ---: | ---: |
| Initial connection | 1 | 787.96 | — | 0 |
| Sequential warm | 10 | 80.20, 79.81, 80.02, 79.52, 80.37, 81.01, 79.44, 79.07, 81.46, 79.30 | — | 0 |
| Concurrent batch 1 | 3 | 102.69, 102.49, 102.44 | 102.72 | 0 |
| Concurrent batch 2 | 3 | 79.85, 79.75, 79.74 | 79.89 | 0 |

Warm mean 80.02 ms, median 79.92 ms, range 79.07–81.46 ms. Each batch awaited three simultaneous calls using Promise.all. Prisma may batch identical lookups. These observations show concurrent caller completion without proving three separate SQL executions or saturated connections. Neither the initial call nor the short sample establishes production performance.

### Post-idle observation

The initial test disconnected by 14:18:01 IST. After 14:23:14 IST, following over five minutes without test traffic, a fresh pooled client completed its first read in **2,100.68 ms** and the immediately following warm read in **100.23 ms** (2 calls, 0 failures, no retries). Both temporary scripts were removed. The Console required login, so suspension and other clients' activity could not be verified. This demonstrates successful fresh connection after idle time. It does not establish cold-start latency or automatic recovery of a stale pooled session.

### Backup and remaining gates

Neither pg_dump nor pg_restore was found on PATH or in the checked standard PostgreSQL and pgAdmin locations. No tools were installed. No export was created, no archive was listed and no restore was attempted. Recovery remains unproven.

Before production, verify the actual Free plan and billing safeguards, confirm suspension and recovery behavior, measure from the future application region under representative usage and budget for synchronization and export traffic. Complete the encrypted off-site export and isolated restore rehearsal under AD07. Privacy, deletion, account isolation, browser-independent execution, hosting eligibility and total ₹0 operation remain open. No vendor or architecture decision changed.

# Milestone 3B.1 · Private capture

2026-12-31 · CODEX-3B1 · feature/milestone-3b-private-capture from b685c278c0bbdbbea942206df5dca5e040aea417. Public task label. Milestone-specific model, reasoning effort and token counters: Not available in source records.

## Request and implementation

Owner brief: deliver private resources and independent work notes with safe retries. Owner authorized private configuration loading for tools and target checks. [R3–R5](../../docs/PRD.md) → [D10](../../docs/decision-log.md) → [architecture §§3, 9, 13](../../docs/architecture/architecture.md) → [API contract](../../docs/private-capture.md). Builds on [3A](2026-12-31-milestone-3a.md). Commit, PR and owner/mentor review pending.

Codex inspected Git, identity, storage and migrations, edited handlers, validation and owner-scoped services, compared SQL, deployed the additive migration to the isolated development database and exercised [validation](../../tests/capture.test.ts) and [PostgreSQL cases](../../tests/identity.database.ts). Key uniqueness belongs on Source so one account cannot reuse a key across operations. URL uniqueness would block intentional saves. No new dependencies or identity changes.

## Historical local command evidence before audit fixes

Results observed in terminal during this checkpoint. No CI run or deployment of the application.

| Command or check | Observed result |
|---|---|
| git status, rev-parse and ls-remote | Published baseline matched. Only unrelated root decision log untracked before work |
| prisma format, prisma validate, npm run db:generate | Passed, Prisma 7.10.1 |
| Private target check and prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script | Both endpoints, role, database and TLS matched earlier owner target. Marker present, two migration checksums matched, zero users and sources. Reviewed two nullable columns and one unique index |
| npm run db:migrate, prisma migrate status, same diff with --exit-code | Applied 20261231180000_capture_retries, three migrations current, no drift |
| npm test | 53 passed across three files |
| npm run test:db | 18 passed on isolated Neon. Signed synthetic sessions, mocked headers/runtime, two owners, retries and conflicts, status history, failure rollback, foreign and absent HTTP misses |
| npm run db:check and postflight | Marker verified, both endpoints showed three matching migrations, zero users and sources after teardown |
| npm run typecheck, npm run lint, npm run build | Passed. Production build listed all three new route paths as dynamic |

Initial typecheck found widened category and status strings. Explicit literal unions restored domain typing. The initial rollback assertion expected Prisma P2004 but received P2039. The rerun checked PostgreSQL check violation 23514, unchanged parent count and a successful retry with the same key. The pg driver warned about future TLS mode semantics. Review verify-full before upgrading.

## Review limits

Route tests called handlers with the existing signed-session verifier. Live GitHub login, deployed HTTPS and a browser journey remain unverified. Review validation limits, thumbnail hosts, offset pagination and retry retention before building clients. No extension, dashboard, AI, publishing or synchronization work. Stop for owner and mentor review.

## 3B.1 audit corrections · 2026-12-31

**Ready for technical review. PostgreSQL verification remains pending.** CODEX-3B1-FIX. Source evidence is the owner correction brief, previous review report, working tree and local command outcomes. No new schema changes. The included capture migration predates this correction. No migration, database access, CI run or deployment in this pass.

### Resolution notes

| Review item | Change | Verification |
|---|---|---|
| M1 | src/server/capture-digest.ts signs a stable serialized comparison input with dedicated versioned HMAC-SHA-256. src/server/captures.ts retains owner/key uniqueness. Existing bare SHA-256 values support comparison only. Missing keys or unknown versions fail closed. | tests/capture-security.test.ts passed rotation, legacy, mismatch and configuration checks. No real secrets provisioned. |
| M2 and I3 | src/modules/learning/capture.ts declines video attribution on a custom port or repeated watch v parameter. Ordinary URLs remain OTHER. | tests/capture.test.ts passed for standard ports, custom ports, differing and identical repeated IDs. |
| Status correction and L1 | src/server/captures.ts checks transition count on owned lists and strips it from DTOs. Returning to SAVED stays self-reported. Creation and replay stay CAPTURED. | Mocked history projection passed. Concurrent transitions, actual history counts and round-trip integration assertions added to tests/identity.database.ts, unrun. |
| L2 and rollback | Added simultaneous changed-body and cross-operation conflicts, winner replay, loser rejection and a resource-kind constraint failure with parent count and successful retry assertions. | PostgreSQL tests added, typechecked only. |
| L3 and L4 | src/server/capture-http.ts rejects write queries. New handler tests cover both methods, absent and incorrect Origin, media type, malformed JSON, invalid UTF-8, 128 KiB boundary, cache policy and generic failure response. | Mock service unit tests passed. |
| I1, I2, I4 | Original acknowledgements, sorted input equivalence and offset pagination retained. | See docs/private-capture.md for documented limits. Revisit replay retention before editing or deleting records. |

### Current validation

The isolated source copy excluded environment files and used the existing dependencies via a directory junction. Prisma used an unused local configuration placeholder. The production build used webpack for the isolated dependency layout. First typecheck exited 2 and first build exited 1 because the test configuration type unnecessarily required NODE_ENV. The helper now takes a string settings map. Final rerun:

| Command | Outcome |
|---|---|
| prisma validate | Exit 0, schema valid |
| npm run db:generate | Exit 0, Prisma Client 7.10.1 |
| npm test | Exit 0, 65 tests in four files passed |
| npm run typecheck | Exit 0 |
| npm run lint | Exit 0, zero warnings allowed |
| npm run build -- --webpack | Exit 0, five static pages generated and all three capture paths dynamic |
| npm run test:db | Skipped at owner request. Historical 18 passes do not validate this revision. |

Before release, provision CAPTURE_HMAC_KEYS through protected server configuration and verify the expanded suite on an authorized isolated PostgreSQL target. Retain previous signing versions while reservations exist. No key or environment file is included. Owner and technical mentor approval pending.

## Feature release · 2026-12-31

Owner and mentor reviewed the focused fixes. The final correction on feature/milestone-3b-private-capture supersedes the earlier M1 compatibility note. Only versioned HMAC request proofs are accepted. Tests reject matching bare SHA-256 and stripped HMAC values. Account-scoped lookup, key rotation, video port handling and status provenance remain unchanged. No new migration.

Fresh local checks in an environment-free temporary copy with existing dependencies passed Prisma format (unchanged), validate, client generation, npm test (65 tests, four files), npm run typecheck, npm run lint and npm run build -- --webpack. No local integration tests or persistent database operations. Only disposable PostgreSQL 17 in GitHub Actions is authorized for release validation. Live login and production configuration remain unverified. Model, effort and token counts for this pass: Not available in source records.

GitHub verified [93c803b5ccb77c38b3d4216c49dd2f66fe7a2e4e](https://github.com/shubhamrawat090/devpulse/commit/93c803b5ccb77c38b3d4216c49dd2f66fe7a2e4e) on `feature/milestone-3b-private-capture`. [Actions run 53015212323](https://github.com/shubhamrawat090/devpulse/actions/runs/53015212323) completed successfully, including migration deployment, marker check and integration tests on disposable PostgreSQL 17, plus the production build.

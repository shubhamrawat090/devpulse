# 3C.0C.2 · Execution contracts and synthetic driver

January 2, 2027 · Owner implementation brief, inspected code and local terminal results. Baseline `143edd4100d072797935090522c6a41cffa775b3` with the uncommitted [design](../../docs/architecture/durable-execution-design.md) and [hosted deferral](../reviews/2027-01-02-cloudflare-hosted-deferral.md). Model, effort and token counters — Not available in source records.

[PRD R1, R2, R10](../../docs/PRD.md) → [AD02, AD07, AD08](../../docs/decision-log.md) → [ports](../../src/modules/synchronization/execution.ts) → [test driver](../../tests/execution/synthetic.ts) → [contract tests](../../tests/execution/contract.test.ts). Codex inspected existing types and Vitest discovery, implemented TypeScript contracts and simulated delivery faults, then ran local checks. No commit or CI result for this slice. Owner review pending.

Tests 01–10 map directly to the [reference cases](../../tests/execution/contract.mjs). Case 08 materializes paused status and case 10 uses waiting then partial. Additional cases exercise renewal, stale snapshots, malformed checkpoints, invalid transitions, connection isolation, admission after exhaustion, duplicate effects and delivery failures. Reordering and redelivery are controlled explicitly by the test.

Final local results using existing dependencies:

| Command | Result |
|---|---|
| `npm test` | 111 passed in eight files including 24 new synthetic cases |
| `npm run typecheck -- --incremental false` | Exit 0 |
| `npm run lint` | Exit 0 |

[Limitations](../../src/modules/synchronization/README.md) include single-process execution and one fixed partition. All effects are synthetic. The independent PostgreSQL harness was unchanged and was not run. No SQL durability, external authorization, independent wake-up or hosted recovery claim follows.

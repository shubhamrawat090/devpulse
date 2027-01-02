# Synchronization

Coordinate imports and durable progress. Delegate permission checks to GitHub and record ingestion to activity. Never change a story.

## 3C.0C.2 · Synthetic execution contract

[Execution ports](execution.ts) define internal snapshots and commands for the [proposed design](../../../docs/architecture/durable-execution-design.md). The [fake](../../../tests/execution/synthetic.ts) lives outside application code. Run `npm test -- tests/execution/contract.test.ts` from the root. The [numbered tests](../../../tests/execution/contract.test.ts) follow the [independent PostgreSQL reference](../../../tests/execution/contract.mjs) in order.

The test supplies a trusted synthetic scope, request fingerprint and generation. Each admission uses one fixed unit of four pages with ten ordinal effects each. The store allocates dispatch and holder IDs, copies snapshots and compares the current position on each claim or write. Renewal replaces the prior expiry. A page commit returns the next lease or clears it on completion. A simulated fault discards staged effects. Revocation pauses the job, and reconnection alone cannot restart it. Three consecutive failures stop as failed or partial depending on progress.

The test controls the clock, dispatch order and redelivery. Delivery can be rejected, accepted but dropped, duplicated, or delivered without acknowledgment. Holding a message delays it and selecting a later queue index reorders it. Only the current dispatch can claim, and the store enforces the due time. Transport acceptance alone never advances work.

The fake checks state transitions under deterministic interleavings. Each method mutates memory synchronously before its promise resolves. Competing calls model stale snapshots, not concurrent database transactions. IDs are predictable, counters are internal bigint values and the fake clock starts at zero. No persistence, SQL locking, actor authentication, real grant verification, automatic relay, crash survival or hosted delivery is tested. Retry delays use fixed bounds without jitter. Relay and reclaim budgets, multiple units, cursor migration and coverage aggregation remain future work.

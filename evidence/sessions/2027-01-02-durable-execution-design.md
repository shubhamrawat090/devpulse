# 3C.0C.1 · Durable execution design · January 2, 2027

Source: owner design brief and local inspection at `143edd4100d072797935090522c6a41cffa775b3`. The [owner deferral](../reviews/2027-01-02-cloudflare-hosted-deferral.md) was present only in the working tree. Model, effort and token counters — Not available in source records.

[R1, R2, R10](../../docs/PRD.md) → [AD01–AD05, AD07, AD08](../../docs/decision-log.md) → [proposed design and acceptance matrix](../../docs/architecture/durable-execution-design.md). Codex used Git, PowerShell and source inspection to compare Prisma ownership, credential rotation, approved architecture and the [synthetic contract](../../tests/execution/contract.mjs). The design separates grant generation from credential rotation and delivery from lease ownership.

Design only. No code, migration, runtime test, provider selection or hosted action. Owner review and implementation evidence pending.

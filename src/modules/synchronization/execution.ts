// Internal ports. Owner and connection are resolved by a trusted caller.
// Times are epoch milliseconds. Only the store decides whether a lease is live.
export type Scope = Readonly<{ owner: string; connection: string }>;
export type JobRef = Scope & Readonly<{ jobId: string }>;
export type JobState = "queued" | "running" | "waiting" | "paused" |
  "partial" | "failed" | "cancelled" | "completed";

export type Checkpoint = Readonly<{
  v: 1;
  unit: string;
  revision: bigint;
  nextPage: number;
  nextCursor: string | null;
  safeThrough: number | null;
  done: boolean;
}>;

export type Unit = Readonly<{ id: string; checkpoint: Checkpoint }>;
export type Wake = Readonly<{ dispatchId: string; dueAt: number }>;
export type Dispatch = Wake & Readonly<{
  sequence: bigint;
  state: "pending" | "accepted" | "consumed" | "superseded";
}>;

export type Position = JobRef & Readonly<{
  generation: bigint;
  fence: bigint;
  dispatchId: string;
  revision: bigint;
  unitId: string;
  unitRevision: bigint;
}>;
export type Lease = Position & Readonly<{ holder: string; expiresAt: number }>;
export type Job = JobRef & Readonly<{
  state: JobState;
  generation: bigint;
  fence: bigint;
  revision: bigint;
  activeUnit: Unit;
  dispatch: Dispatch;
  lease: Lease | null;
  failures: number;
  round: number;
}>;

export function position(job: Job): Position {
  return {
    owner: job.owner, connection: job.connection, jobId: job.jobId,
    generation: job.generation, fence: job.fence, revision: job.revision,
    dispatchId: job.dispatch.dispatchId, unitId: job.activeUnit.id,
    unitRevision: job.activeUnit.checkpoint.revision,
  };
}

export type Refusal = "missing" | "blocked" | "conflict" | "stale" |
  "not-due" | "invalid-state" | "invalid-page" | "rolled-back";
export type Outcome<T> = { ok: true; value: T } | { ok: false; reason: Refusal };
export type Page<T> = Readonly<{ checkpoint: Checkpoint; effects: readonly T[] }>;
export type Admission = Scope & Readonly<{
  requestKey: string; fingerprint: string; generation: bigint;
}>;

export interface ExecutionStore<T> {
  admit(input: Admission): Promise<Outcome<Job>>;
  inspect(ref: JobRef): Promise<Outcome<Job>>;
  resolve(dispatchId: string): Promise<Outcome<Position>>;
  acknowledge(dispatchId: string): Promise<Outcome<Job>>;
  claim(expected: Position): Promise<Outcome<Lease>>;
  renew(lease: Lease): Promise<Outcome<Lease>>;
  commitPage(lease: Lease, page: Page<T>): Promise<Outcome<Job>>;
  defer(lease: Lease, retryAfterMs: number): Promise<Outcome<Job>>;
  cancel(ref: JobRef): Promise<Outcome<Job>>;
  recover(expected: Position, verifiedGeneration: bigint): Promise<Outcome<Job>>;
}

// Transport receives a minimal wake-up, never the job, lease or authorization.
export interface DeliveryAdapter {
  send(wake: Wake): Promise<"accepted" | "unknown" | "rejected">;
}

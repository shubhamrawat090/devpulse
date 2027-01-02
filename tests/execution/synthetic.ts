import { position, type Admission, type DeliveryAdapter, type Dispatch,
  type ExecutionStore, type Job, type JobRef, type Lease, type Outcome,
  type Page, type Position, type Refusal, type Scope, type Wake,
} from "../../src/modules/synchronization/execution";

const ok = <T>(value: T): Outcome<T> => ({ ok: true, value: structuredClone(value) });
const no = (reason: Refusal) => ({ ok: false as const, reason });
const same = (a: Scope, b: Scope) => a.owner === b.owner && a.connection === b.connection;
const matches = (job: Job, expected: Position) =>
  Object.entries(position(job)).every(([k, v]) => expected[k as keyof Position] === v);

type Row = { input: Admission; job: Job; effects: number[] };
const leaseMs = 60_000;

// One fixed synthetic partition. Never trust a task to choose the next offset.
export function pageFor(lease: Lease): Page<number> {
  const page = Number(lease.unitRevision);
  return {
    checkpoint: { v: 1, unit: "fixture", revision: lease.unitRevision + 1n,
      nextPage: page + 1, nextCursor: null, safeThrough: null, done: page === 3 },
    effects: Array.from({ length: 10 }, (_, i) => page * 10 + i + 1),
  };
}

function validPage(lease: Lease, page: Page<number>) {
  const expected = pageFor(lease);
  const cp = page?.checkpoint;
  return cp && Object.keys(cp).length === Object.keys(expected.checkpoint).length &&
    Object.entries(expected.checkpoint).every(([k, v]) => cp[k as keyof typeof cp] === v) &&
    Array.isArray(page.effects) && page.effects.length === 10 &&
    expected.effects.every((n, i) => page.effects[i] === n);
}

// Each operation runs synchronously up to its return. No simulated SQL locks.
export class SyntheticStore implements ExecutionStore<number> {
  private rows = new Map<string, Row>();
  private grants = new Map<string, bigint>();
  private blocked = new Set<string>();
  private serial = 0;
  private now = 0;
  failAfterFive = false;

  advance(ms: number) {
    if (!Number.isSafeInteger(ms) || ms < 0) throw new Error("Invalid clock advance");
    this.now += ms;
  }

  private generation(scope: Scope) {
    const key = JSON.stringify([scope.owner, scope.connection]);
    return this.blocked.has(key) ? null : this.grants.get(key) ?? 1n;
  }

  private dispatch(sequence: bigint, delay = 0): Dispatch {
    return { dispatchId: "dispatch-" + ++this.serial, sequence,
      dueAt: this.now + delay, state: "pending" };
  }

  private find(ref: JobRef) {
    const row = this.rows.get(ref.jobId);
    return row && same(row.job, ref) ? row : undefined;
  }

  private busy(scope: Scope, except?: Row) {
    return [...this.rows.values()].some(row => row !== except && same(row.job, scope) &&
      ["queued", "running", "waiting", "paused"].includes(row.job.state));
  }

  async admit(input: Admission) {
    if (input.generation !== this.generation(input)) return no("blocked");
    const prior = [...this.rows.values()].find(row => same(row.job, input) &&
      row.input.requestKey === input.requestKey);
    if (prior) return prior.input.fingerprint === input.fingerprint &&
      prior.input.generation === input.generation ? ok(prior.job) : no("conflict");
    if (this.busy(input)) return no("conflict");
    const job: Job = {
      jobId: "job-" + ++this.serial, owner: input.owner, connection: input.connection,
      generation: input.generation, fence: 0n, revision: 0n, state: "queued",
      failures: 0, round: 0, dispatch: this.dispatch(1n), lease: null,
      activeUnit: { id: "fixture", checkpoint: { v: 1, unit: "fixture", revision: 0n,
        nextPage: 0, nextCursor: null, safeThrough: null, done: false } },
    };
    this.rows.set(job.jobId, { input: structuredClone(input), job, effects: [] });
    return ok(job);
  }

  async inspect(ref: JobRef) {
    const row = this.find(ref);
    return row ? ok(row.job) : no("missing");
  }

  effects(ref: JobRef) {
    return this.find(ref)?.effects.slice();
  }

  private current(id: string) {
    return [...this.rows.values()].find(row => row.job.dispatch.dispatchId === id);
  }

  async resolve(id: string) {
    const row = this.current(id);
    return row ? ok(position(row.job)) : no("missing");
  }

  async acknowledge(id: string) {
    const row = this.current(id);
    if (!row) return no("missing");
    const { dispatch } = row.job;
    if (dispatch.state === "pending") {
      row.job = { ...row.job, dispatch: { ...dispatch, state: "accepted" } };
    }
    return ok(row.job);
  }

  async claim(expected: Position) {
    const row = this.find(expected);
    if (!row) return no("missing");
    const j = row.job;
    if (j.generation !== this.generation(j)) return no("blocked");
    if (!matches(j, expected)) return no("stale");
    const expired = j.state === "running" && j.lease && j.lease.expiresAt <= this.now;
    if (!expired && j.state !== "queued" && j.state !== "waiting") return no("invalid-state");
    if (j.dispatch.dueAt > this.now) return no("not-due");
    const lease = { ...position(j), fence: j.fence + 1n,
      holder: "holder-" + ++this.serial, expiresAt: this.now + leaseMs };
    row.job = { ...j, state: "running", lease, fence: lease.fence,
      dispatch: { ...j.dispatch, state: "consumed" } };
    return ok(lease);
  }

  private writable(lease: Lease) {
    const row = this.find(lease);
    if (!row) return no("missing");
    const j = row.job;
    if (j.generation !== this.generation(j)) return no("blocked");
    if (!matches(j, lease) || j.state !== "running" || !j.lease ||
        j.lease.holder !== lease.holder || j.lease.expiresAt !== lease.expiresAt ||
        j.lease.expiresAt <= this.now) return no("stale");
    return { ok: true as const, row };
  }

  async renew(lease: Lease) {
    const check = this.writable(lease);
    if (!check.ok) return check;
    const renewed = { ...check.row.job.lease!, expiresAt: this.now + leaseMs };
    check.row.job = { ...check.row.job, lease: renewed };
    return ok(renewed);
  }

  async commitPage(lease: Lease, page: Page<number>) {
    const check = this.writable(lease);
    if (!check.ok) return check;
    if (!validPage(lease, page)) return no("invalid-page");
    const { row } = check;
    const staged = row.effects.concat(page.effects.slice(0, 5));
    if (this.failAfterFive) {
      this.failAfterFive = false;
      return no("rolled-back");
    }
    const checkpoint = structuredClone(page.checkpoint);
    const revision = row.job.revision + 1n;
    const next: Job = { ...row.job, revision, failures: 0,
      activeUnit: { id: checkpoint.unit, checkpoint },
      state: checkpoint.done ? "completed" : "running",
      lease: checkpoint.done ? null : { ...row.job.lease!, revision, unitRevision: checkpoint.revision },
    };
    row.effects = staged.concat(page.effects.slice(5));
    row.job = next;
    return ok(next);
  }

  async defer(lease: Lease, retryAfterMs: number) {
    const check = this.writable(lease);
    if (!check.ok) return check;
    if (!Number.isSafeInteger(retryAfterMs) || retryAfterMs < 0) return no("conflict");
    const { row } = check;
    const j = row.job;
    const failures = j.failures + 1;
    const delay = Math.max(retryAfterMs, failures === 1 ? 2000 : 4000);
    row.job = { ...j, failures, lease: null,
      state: failures < 3 ? "waiting" : j.revision ? "partial" : "failed",
      dispatch: failures < 3 ? this.dispatch(j.dispatch.sequence + 1n, delay) :
        { ...j.dispatch, state: "superseded", dueAt: this.now + retryAfterMs } };
    return ok(row.job);
  }

  private stop(row: Row, state: "paused" | "cancelled") {
    const j = row.job;
    row.job = { ...j, state, fence: j.fence + 1n, lease: null,
      dispatch: { ...j.dispatch, state: "superseded" } };
  }

  revoke(scope: Scope) {
    const key = JSON.stringify([scope.owner, scope.connection]);
    this.grants.set(key, (this.grants.get(key) ?? 1n) + 1n);
    this.blocked.add(key);
    for (const row of this.rows.values()) {
      if (same(row.job, scope) && ["queued", "running", "waiting"].includes(row.job.state))
        this.stop(row, "paused");
    }
  }

  reconnect(scope: Scope) {
    this.blocked.delete(JSON.stringify([scope.owner, scope.connection]));
  }

  async cancel(ref: JobRef) {
    const row = this.find(ref);
    if (!row) return no("missing");
    if (!["queued", "running", "waiting", "paused"].includes(row.job.state)) return no("invalid-state");
    this.stop(row, "cancelled");
    return ok(row.job);
  }

  async recover(expected: Position, verifiedGeneration: bigint) {
    const row = this.find(expected);
    if (!row) return no("missing");
    const j = row.job;
    if (verifiedGeneration !== this.generation(j)) return no("blocked");
    if (!matches(j, expected)) return no("stale");
    if (!["paused", "partial", "failed"].includes(j.state)) return no("invalid-state");
    if (this.busy(j, row)) return no("conflict");
    if (j.dispatch.dueAt > this.now) return no("not-due");
    row.job = { ...j, generation: verifiedGeneration, state: "queued",
      fence: j.fence + 1n, failures: 0, round: j.round + 1,
      dispatch: this.dispatch(j.dispatch.sequence + 1n) };
    return ok(row.job);
  }
}

export class SyntheticDelivery implements DeliveryAdapter {
  mode: "normal" | "duplicate" | "lost" | "rejected" | "lost-ack" = "normal";
  private queue: string[] = [];

  async send({ dispatchId }: Wake) {
    if (this.mode === "rejected") return "rejected" as const;
    if (this.mode !== "lost") this.queue.push(dispatchId);
    if (this.mode === "duplicate") this.queue.push(dispatchId);
    return this.mode === "lost-ack" ? "unknown" as const : "accepted" as const;
  }

  // The test controls time and arrival order, including early and late delivery.
  take(index = 0) {
    return this.queue.splice(index, 1)[0] as string | undefined;
  }
}

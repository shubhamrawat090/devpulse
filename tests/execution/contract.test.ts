import { describe, expect, it } from "vitest";
import { position, type Lease, type Outcome } from "../../src/modules/synchronization/execution";
import { pageFor, SyntheticDelivery, SyntheticStore } from "./synthetic";

const input = { owner: "alpha", connection: "fixture", generation: 1n,
  requestKey: "initial", fingerprint: "four-pages" };

function value<T>(result: Outcome<T>): T {
  if (!result.ok) throw new Error(result.reason);
  return result.value;
}

async function setup() {
  const store = new SyntheticStore();
  const job = value(await store.admit(input));
  const read = async () => value(await store.inspect(job));
  const claim = async () => value(await store.claim(position(await read())));
  const write = async (l: Lease) => value(await store.commitPage(l, pageFor(l)));
  return { store, job, read, claim, write };
}

async function finish(store: SyntheticStore, first: Lease) {
  let lease: Lease | null = first;
  while (lease) lease = value(await store.commitPage(lease, pageFor(lease))).lease;
  expect(value(await store.inspect(first)).state).toBe("completed");
  expect(store.effects(first)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
}

describe("3C.0A parity in memory", () => {
  it("01 completes ten jobs across two owners", async () => {
    const s = new SyntheticStore();
    for (let n = 0; n < 10; n++) {
      const job = value(await s.admit({ ...input, owner: n % 2 ? "alpha" : "beta", requestKey: String(n) }));
      await finish(s, value(await s.claim(position(job))));
    }
  });

  it("02 denies foreign reads, claims, writes, renewals and cancellation", async () => {
    const { store, job, claim } = await setup();
    const foreign = { ...position(job), owner: "beta" };
    expect(await store.inspect(foreign)).toEqual(await store.inspect({ ...job, jobId: "absent" }));
    expect((await store.claim(foreign)).ok).toBe(false);
    const bad = { ...await claim(), owner: "beta" };
    for (const result of [await store.cancel(bad), await store.defer(bad, 0),
      await store.renew(bad), await store.commitPage(bad, pageFor(bad))])
      expect(result).toEqual({ ok: false, reason: "missing" });
    expect(store.effects(foreign)).toBeUndefined();
    expect(store.effects(job)).toEqual([]);
  });

  it("03 accepts one claim for two contenders on the same snapshot", async () => {
    const { store, job } = await setup();
    const results = await Promise.all([store.claim(position(job)), store.claim(position(job))]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(value(await store.inspect(job)).fence).toBe(1n);
  });

  it("04 deduplicates admission and delivery including late acceptance", async () => {
    const { store, job, read } = await setup();
    expect(value(await store.admit(input))).toEqual(job);
    expect((await store.admit({ ...input, fingerprint: "other" })).ok).toBe(false);
    expect((await store.admit({ ...input, requestKey: "other" })).ok).toBe(false);
    const bus = new SyntheticDelivery();
    bus.mode = "duplicate";
    await bus.send(job.dispatch);
    const lease = value(await store.claim(value(await store.resolve(bus.take()!))));
    expect(value(await store.acknowledge(job.dispatch.dispatchId)).dispatch.state).toBe("consumed");
    expect((await store.claim(value(await store.resolve(bus.take()!)))).ok).toBe(false);
    await finish(store, lease);
    expect(value(await store.admit(input))).toEqual(await read());
    expect((await store.claim(position(await read()))).ok).toBe(false);
    const next = value(await store.admit({ ...input, requestKey: "next" }));
    expect((await store.claim({ ...position(next), dispatchId: lease.dispatchId })).ok).toBe(false);
  });

  it("05 discards five staged effects on fault", async () => {
    const { store, job, claim, read } = await setup();
    const l = await claim();
    store.failAfterFive = true;
    expect(await store.commitPage(l, pageFor(l))).toEqual({ ok: false, reason: "rolled-back" });
    expect(store.effects(job)).toEqual([]);
    expect((await read()).revision).toBe(0n);
    await finish(store, l);
  });

  it("06 loses page acknowledgment and resumes after expiry from page one", async () => {
    const { store, claim, read, write } = await setup();
    const a = await claim();
    await write(a);
    store.advance(60000);
    const durable = await read();
    expect(durable.activeUnit.checkpoint.nextPage).toBe(1);
    expect(store.effects(durable)).toHaveLength(10);
    const b = value(await store.claim(position(durable)));
    expect(b.fence).toBeGreaterThan(a.fence);
    expect(b.holder).not.toBe(a.holder);
    await finish(store, b);
  });

  it("07 fences expired claims before and after takeover", async () => {
    const { store, claim } = await setup();
    const old = await claim();
    store.advance(60000);
    expect((await store.renew(old)).ok).toBe(false);
    expect((await store.commitPage(old, pageFor(old))).ok).toBe(false);
    const fresh = await claim();
    expect((await store.commitPage(old, pageFor(old))).ok).toBe(false);
    expect((await store.renew({ ...fresh, fence: old.fence })).ok).toBe(false);
    await finish(store, fresh);
  });

  it("08 pauses revoked work and requires verified reconnection plus explicit recovery", async () => {
    const { store, write, claim, read } = await setup();
    const l = (await write(await claim())).lease!;
    store.revoke(input);
    const paused = await read();
    expect(paused).toMatchObject({ state: "paused", lease: null });
    expect(store.effects(l)).toHaveLength(10);
    expect((await store.recover(position(paused), 2n)).ok).toBe(false);
    expect((await store.claim(position(paused))).ok).toBe(false);
    store.reconnect(input);
    expect((await store.recover(position(paused), 1n)).ok).toBe(false);
    const recovered = value(await store.recover(position(paused), 2n));
    expect(recovered.jobId).toBe(l.jobId);
    for (const generation of [1n, 2n])
      expect((await store.commitPage({ ...l, generation }, pageFor(l))).ok).toBe(false);
    await finish(store, await claim());
  });

  it("09 cancels before the final page and rejects revival", async () => {
    const { store, job, claim, write } = await setup();
    let l = await claim();
    for (let i = 0; i < 3; i++) l = (await write(l)).lease!;
    const cancelled = value(await store.cancel(job));
    expect(cancelled.state).toBe("cancelled");
    expect((await store.commitPage(l, pageFor(l))).ok).toBe(false);
    expect((await store.claim(position(cancelled))).ok).toBe(false);
    expect((await store.recover(position(cancelled), 1n)).ok).toBe(false);
    expect(store.effects(job)).toHaveLength(30);
  });

  it("10 stops on the third failure and preserves retry floors across manual recovery", async () => {
    const { store, claim, write, read } = await setup();
    let l = (await write(await claim())).lease!;
    for (let i = 1; i <= 3; i++) {
      const result = value(await store.defer(l, 5000));
      expect(result.failures).toBe(i);
      expect(result.state).toBe(i === 3 ? "partial" : "waiting");
      expect((await store.claim(position(result))).ok).toBe(false);
      expect((await store.defer(l, 0)).ok).toBe(false);
      if (i === 3) expect((await store.recover(position(result), 1n)).ok).toBe(false);
      store.advance(5000);
      if (i < 3) l = await claim();
    }
    const stopped = position(await read());
    expect((await store.claim(stopped)).ok).toBe(false);
    expect(store.effects(l)).toHaveLength(10);
    expect(value(await store.recover(stopped, 1n)).round).toBe(1);
    await finish(store, await claim());
  });
});

it("renews a live lease and rejects stale page, holder and revision snapshots", async () => {
  const { store, claim, read, write } = await setup();
  const l = await claim();
  store.advance(20000);
  const renewed = value(await store.renew(l));
  store.advance(40000);
  expect((await store.claim(position(await read()))).ok).toBe(false);
  for (const stale of [l, { ...renewed, holder: "other" }, { ...renewed, revision: 1n },
    { ...renewed, unitRevision: 1n }, { ...renewed, generation: 9n }])
    expect((await store.commitPage(stale, pageFor(renewed))).ok).toBe(false);
  await write(renewed);
  expect((await store.commitPage(renewed, pageFor(renewed))).ok).toBe(false);
  expect(store.effects(l)).toHaveLength(10);
});

it("models rejected, lost, unacknowledged, delayed and reordered deliveries", async () => {
  const { store, job, read } = await setup();
  const bus = new SyntheticDelivery();
  bus.mode = "rejected";
  expect(await bus.send(job.dispatch)).toBe("rejected");
  expect(bus.take()).toBeUndefined();
  bus.mode = "lost";
  expect(await bus.send(job.dispatch)).toBe("accepted");
  await store.acknowledge(job.dispatch.dispatchId);
  expect(bus.take()).toBeUndefined();
  expect((await read()).state).toBe("queued");
  bus.mode = "lost-ack";
  expect(await bus.send(job.dispatch)).toBe("unknown");
  const original = bus.take()!;
  await bus.send(job.dispatch);
  const l = value(await store.claim(value(await store.resolve(original))));
  const wait = value(await store.defer(l, 0));
  bus.mode = "normal";
  await bus.send(wait.dispatch);
  const newest = value(await store.resolve(bus.take(1)!));
  expect(await store.claim(newest)).toEqual({ ok: false, reason: "not-due" });
  store.advance(2500);
  const current = value(await store.claim(newest));
  expect((await store.resolve(bus.take()!)).ok).toBe(false);
  expect((await store.acknowledge(original)).ok).toBe(false);
  await finish(store, current);
});

it("rejects invalid transitions and exhaustion without progress ends failed", async () => {
  const { store, claim, read, job } = await setup();
  expect((await store.recover(position(job), 1n)).ok).toBe(false);
  for (let i = 0; i < 3; i++) {
    const l = await claim();
    expect((await store.defer(l, -1)).ok).toBe(false);
    value(await store.defer(l, 0));
    store.advance(4000);
  }
  expect((await read()).state).toBe("failed");
  value(await store.recover(position(await read()), 1n));
  await finish(store, await claim());
  const done = await read();
  expect((await store.cancel(done)).ok).toBe(false);
  expect((await store.recover(position(done), 1n)).ok).toBe(false);
});

it("rejects duplicate effects and isolates caller-owned snapshots", async () => {
  const { store, claim, read } = await setup();
  const l = await claim();
  const page = pageFor(l);
  const effects = [...page.effects];
  effects[9] = effects[0];
  expect(await store.commitPage(l, { ...page, effects })).toEqual({ ok: false, reason: "invalid-page" });
  expect(store.effects(l)).toEqual([]);
  const snapshot = value(await store.commitPage(l, page));
  Object.assign(snapshot.activeUnit.checkpoint, { done: true });
  expect((await read()).activeUnit.checkpoint.done).toBe(false);
});

it("requires the connection slot for recovery and isolates other connections", async () => {
  const { store, claim, read } = await setup();
  for (let i = 0; i < 3; i++) {
    value(await store.defer(await claim(), 0));
    store.advance(4000);
  }
  const previous = position(await read());
  const other = value(await store.admit({ ...input, connection: "second" }));
  const active = value(await store.admit({ ...input, requestKey: "new" }));
  expect(await store.recover(previous, 1n)).toEqual({ ok: false, reason: "conflict" });
  value(await store.cancel(active));
  value(await store.recover(previous, 1n));
  store.revoke(input);
  expect(value(await store.inspect(other)).state).toBe("queued");
  expect((await store.admit({ ...input, generation: 2n })).ok).toBe(false);
});

it.each([{ v: 2 }, { unit: "foreign" }, { nextPage: -1 }, { nextPage: 2 },
  { revision: 0n }, { nextCursor: "unexpected" }, { done: true }, { safeThrough: 0 },
  { extra: true }])("rejects malformed checkpoint %o without progress", async patch => {
  const { store, claim, read } = await setup();
  const l = await claim();
  const page = pageFor(l);
  const invalid = { ...page, checkpoint: { ...page.checkpoint, ...patch } } as typeof page;
  expect(await store.commitPage(l, invalid)).toEqual({ ok: false, reason: "invalid-page" });
  expect((await read()).revision).toBe(0n);
  expect(store.effects(l)).toEqual([]);
});

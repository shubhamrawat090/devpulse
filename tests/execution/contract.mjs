import test from "node:test";
import assert from "node:assert/strict";
import { disposable } from "./disposable.mjs";
import { claim, enqueue, halfway, inspect, revoke, transition } from "./jobs.mjs";

test("disposable execution contract", async t => {
  try {
    await disposable(async (db, peer) => {
      const read = job => inspect(db, job.owner, job.id);
      async function create(id, owner = "alpha") {
        const job = { owner, id, generation: 1, dispatch: "attempt-" + id };
        assert.equal(await enqueue(db, job), 1);
        const pending = await read(job);
        assert.equal(pending.intent, "pending");
        return pending;
      }
      async function check(job, state, page, worker = db) {
        const row = await inspect(worker, job.owner, job.id);
        assert.equal(row.state, state);
        assert.equal(row.page, page);
        assert.equal(row.effects, page * 10);
        assert.equal(row.intent, "accepted");
      }
      async function finish(lease, worker = db) {
        for (let n = lease.page; n < 4; n++) lease = await transition(worker, lease);
        await check(lease, "completed", 4, worker);
        return lease;
      }
      // Only fixed scenario names and sanitized failures go to CI.
      async function scenario(name, run) {
        await t.test(name, async () => {
          try {
            await run();
          } catch (error) {
            const category = error instanceof assert.AssertionError ? "assertion" : "operation";
            throw new Error(`Scenario ${name} failed (${category})`);
          }
        });
      }

      await scenario("01 ten jobs, forty effects each", async () => {
        for (let i = 0; i < 10; i++) {
          const job = await create("normal-" + i, i % 2 ? "alpha" : "beta");
          await finish(await claim(db, job));
        }
      });

      await scenario("02 foreign owner denied", async () => {
        const job = await create("private");
        const foreign = { ...job, owner: "beta" };
        assert.equal(await read(foreign), undefined);
        assert.equal(await claim(peer, foreign), null);
        const lease = await transition(db, await claim(db, job));
        assert.equal(await read(foreign), undefined);
        for (const action of ["page", "cancel", "failure"]) {
          assert.equal(await transition(peer, { ...lease, owner: "beta" }, action), null);
        }
        await check(job, "running", 1);
        await finish(lease);
      });

      await scenario("03 simultaneous claims", async () => {
        const job = await create("race");
        const attempts = await Promise.allSettled([claim(db, job), claim(peer, job)]);
        assert.ok(attempts.every(a => a.status === "fulfilled"));
        const wins = attempts.map(a => a.value).filter(Boolean);
        assert.equal(wins.length, 1);
        assert.equal(wins[0].fence, 1);
        await finish(wins[0]);
      });

      await scenario("04 logical and dispatch duplicates", async () => {
        const job = await create("duplicate");
        assert.equal(await enqueue(peer, { ...job, dispatch: "another-attempt" }), 0);
        assert.equal(await enqueue(peer, { ...job, id: "other-job" }), 0);
        const lease = await claim(db, job);
        assert.equal(await claim(peer, job), null);
        const done = await finish(lease);
        assert.equal(await enqueue(peer, job), 0);
        assert.equal(await claim(peer, done), null);
        assert.equal(await transition(peer, lease), null);
        await check(job, "completed", 4);
      });

      await scenario("05 rollback after five inserts", async () => {
        const lease = await claim(db, await create("rollback"));
        await assert.rejects(transition(db, lease, "rollback"), error => error === halfway);
        await check(lease, "running", 0);
        await finish(lease);
      });

      await scenario("06 lost acknowledgment after commit", async () => {
        const job = await create("uncertain");
        const first = await claim(db, job);
        await transition(db, first); // A disappears. Discard its committed result.

        // The fault injector advances lease expiry without another action by A.
        const snapshot = () => inspect(peer, job.owner, job.id);
        assert.ok(await transition(peer, await snapshot(), "expire"));
        const durable = await snapshot();
        assert.equal(durable.page, 1);
        assert.equal(durable.effects, 10);
        assert.equal(durable.lease_executable, false);

        const second = await claim(peer, durable);
        assert.ok(second.fence > first.fence);
        assert.equal(second.page, 1);
        assert.equal(second.dispatch, job.dispatch);
        // The primary key and ordinal range make 40 rows exactly 40 unique effects.
        await finish(second, peer);
      });

      await scenario("07 expired lease and stale fence", async () => {
        const old = await claim(db, await create("expired"));
        await transition(db, old, "expire");
        assert.equal(await transition(db, old), null);
        const next = await claim(peer, await read(old));
        assert.ok(next.fence > old.fence);
        assert.equal(await transition(db, old), null);
        await check(old, "running", 0);
        await finish(next);
      });

      await scenario("08 revoked generation", async () => {
        const lease = await transition(db, await claim(db, await create("revoked", "beta")));
        assert.equal((await read(lease)).lease_executable, true);
        assert.equal(await revoke(peer, "beta", lease.generation), 1);
        assert.equal(await transition(db, lease), null);
        assert.equal(await transition(db, { ...lease, generation: 2 }), null);
        assert.equal(await claim(db, lease), null);
        assert.equal(await enqueue(db, { ...lease, id: "late", dispatch: "late-attempt" }), null);
        const blocked = await read(lease);
        assert.equal(blocked.state, "running"); // Last persisted lifecycle state only.
        assert.equal(blocked.revoked, true);
        assert.equal(blocked.lease_executable, false);
        assert.equal(blocked.page, 1);
        assert.equal(blocked.effects, 10);
      });

      await scenario("09 cancellation before final page", async () => {
        let lease = await claim(db, await create("cancel"));
        for (let i = 0; i < 3; i++) lease = await transition(db, lease);
        const cancelled = await transition(peer, lease, "cancel");
        assert.equal(await transition(db, lease), null);
        assert.equal(await claim(db, cancelled), null);
        await check(lease, "cancelled", 3);
      });

      await scenario("10 retry exhaustion", async () => {
        let lease = await transition(db, await claim(db, await create("exhaust")));
        for (let i = 1; i <= 3; i++) {
          const result = await transition(db, lease, "failure");
          assert.equal(result.failures, i);
          assert.equal(await transition(peer, lease), null);
          await check(result, i === 3 ? "failed" : "queued", 1);
          lease = await claim(peer, result);
        }
        assert.equal(lease, null);
      });
    });
  } catch {
    throw new Error("Disposable CI guard, target verification, setup or cleanup failed");
  }
});

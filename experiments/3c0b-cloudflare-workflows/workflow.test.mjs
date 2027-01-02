import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { simulator } from "./local.mjs";

const runtime = simulator();
after(() => runtime.dispose());

test("private config declares exactly one EU Workflow and no public routes", () => {
  const config = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8"));
  assert.deepEqual(config, {
    $schema: "./node_modules/wrangler/config-schema.json",
    name: "devpulse-3c0b-synthetic-spike",
    main: "worker.mts",
    compatibility_date: "2027-01-02",
    workers_dev: false,
    preview_urls: false,
    send_metrics: false,
    workflows: [{
      binding: "SPIKE",
      jurisdiction: "eu",
      class_name: "SyntheticWorkflow",
      name: "devpulse-3c0b-synthetic",
    }],
  });
});

test("hosted entry cannot start or inspect instances via HTTP", async () => {
  const isolated = simulator(0, true);
  try {
    for (const method of ["GET", "POST"]) {
      const response = await isolated.dispatchFetch("http://localhost/runs/synthetic-normal-1", { method });
      assert.equal(response.status, 404);
      assert.equal(await response.text(), "");
    }
  } finally {
    await isolated.dispose();
  }
});

async function call(id, method = "GET", options = {}) {
  const origin = (await runtime.ready).origin;
  const response = await fetch(origin + "/runs/" + id, {
    method, ...options, headers: { connection: "close", ...options.headers },
    signal: AbortSignal.timeout(5000),
  });
  return { code: response.status, ...await response.json() };
}

async function terminal(id) {
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    const result = await call(id);
    assert.equal(result.code, 200);
    assert.equal(result.id, id);
    if (["complete", "errored", "terminated"].includes(result.status)) return result;
    await wait(250);
  }
  assert.fail("No terminal state within 20 seconds");
}

test("rejects free-form IDs, arbitrary input, browser origins and unsupported methods", async () => {
  assert.equal((await call("wrong", "POST")).code, 404);
  assert.equal((await call("synthetic-normal-4?x=1", "POST")).code, 400);
  assert.equal((await call("synthetic-normal-4", "POST", { body: "{}" })).code, 400);
  assert.equal((await call("synthetic-normal-4", "POST", { headers: { Origin: "https://example.invalid" } })).code, 400);
  assert.equal((await call("synthetic-normal-4", "DELETE")).code, 405);
});

test("cold concurrent burst has one creator and a stable completed result", async () => {
  const id = "synthetic-normal-6";
  const replies = await Promise.all(Array.from({ length: 8 }, () => call(id, "POST")));
  assert.ok(replies.every(r => r.id === id));
  assert.equal(replies.filter(r => r.code === 202 && r.disposition === "created").length, 1);
  assert.equal(replies.filter(r => r.code === 200 && r.disposition === "existing").length, 7);
  const done = await terminal(id);
  assert.equal(done.status, "complete");
  assert.equal(done.output.value, 40);
  assert.deepEqual(await call(id, "POST"), { ...done, disposition: "existing" });
});

test("closed start connection, deliberate wait, duplicate during and after execution", async () => {
  const id = "synthetic-normal-1";
  const start = Date.now();
  assert.deepEqual(await call(id, "POST"), { code: 202, id, disposition: "created" });
  const duplicate = await call(id, "POST");
  assert.equal(duplicate.code, 200);
  assert.equal(duplicate.disposition, "existing");
  assert.equal(duplicate.id, id);
  assert.ok(["queued", "running", "waiting"].includes(duplicate.status));
  // Leave the engine running without a client or status polling during the sleep.
  await wait(2200);
  const done = await terminal(id);
  assert.equal(done.status, "complete");
  assert.equal(done.output.value, 40);
  assert.equal(done.output.attempt, 1);
  assert.ok(done.output.elapsedMs >= 1900);
  console.log("Interval between step callbacks:", done.output.elapsedMs, "ms");
  assert.match(done.output.mark, /^[0-9a-f-]{36}$/);
  const replay = await call(id, "POST");
  assert.deepEqual(replay, { ...done, disposition: "existing" });
  console.log("Normal completion observed after", Date.now() - start, "ms");
});

test("concurrent starts resolve to one execution", async () => {
  const id = "synthetic-normal-5";
  const replies = await Promise.all([call(id, "POST"), call(id, "POST")]);
  assert.deepEqual(replies.map(r => r.disposition).sort(), ["created", "existing"]);
  assert.deepEqual(replies.map(r => r.code).sort(), [200, 202]);
  assert.equal((await terminal(id)).status, "complete");
});

test("one injected failure recovers on the second attempt", async () => {
  const id = "synthetic-retry-2";
  assert.equal((await call(id, "POST")).code, 202);
  const done = await terminal(id);
  assert.equal(done.status, "complete");
  assert.equal(done.output.attempt, 2);
  assert.equal(done.output.value, 40);
});

test("retry exhaustion reports a sanitized terminal failure", async () => {
  const id = "synthetic-fail-3";
  assert.equal((await call(id, "POST")).code, 202);
  assert.deepEqual(await terminal(id), {
    id, code: 200, disposition: "lookup", status: "errored", error: "Synthetic step failed",
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import { allowed } from "./disposable.mjs";

// Pure configuration tests. Never construct a client.
const fixture = {
  GITHUB_ACTIONS: "true", CI: "true", GITHUB_REPOSITORY: "shubhamrawat090/devpulse",
  GITHUB_JOB: "verify", RUNNER_ENVIRONMENT: "github-hosted",
  DEVPULSE_SYNTHETIC: "disposable-actions-postgres17",
  SERVICE_CONTAINER: "a".repeat(64), DEVPULSE_CLUSTER: "1".repeat(19),
};

test("requires every CI marker", () => {
  assert.equal(allowed(fixture), true);
  for (const name of Object.keys(fixture)) assert.equal(allowed({ ...fixture, [name]: "" }), false);
});

test("refuses ambient database configuration", () => {
  for (const name of ["DATABASE_URL", "DIRECT_URL", "PGHOST", "PGSERVICE", "PGOPTIONS",
    "PGPASSWORD", "PGDATABASE", "PGUSER", "PGPORT"]) {
    for (const key of [name, name.toLowerCase()]) {
      assert.equal(allowed({ ...fixture, [key]: "invalid" }), false, key);
      assert.equal(allowed({ ...fixture, [key]: "" }), false, key);
    }
  }
});

test("refuses self-hosted runners and malformed service identifiers", () => {
  assert.equal(allowed({ ...fixture, RUNNER_ENVIRONMENT: "self-hosted" }), false);
  assert.equal(allowed({ ...fixture, DEVPULSE_CLUSTER: "wrong" }), false);
  assert.equal(allowed({ ...fixture, SERVICE_CONTAINER: "wrong" }), false);
});

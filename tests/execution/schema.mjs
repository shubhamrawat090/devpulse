// Only invoked after the existing Foundation migrations and isolated 3C.0A suite.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { disposable, transaction } from "./disposable.mjs";

const migrations = [
  "20261230000000_foundation",
  "20261231000000_identity_and_private_sources",
  "20261231180000_capture_retries",
  "20270102000000_synthetic_execution_schema",
];

const tables = ["connection", "selection", "job", "unit", "dispatch", "effect", "coverage"];
const c = "owner_id, connection_id";
const j = c + ", job_id";
const u = j + ", unit_id";
const keys = {
  connection: c, selection: c + ", selection_id", job: j, unit: u,
  dispatch: j + ", dispatch_id", effect: u + ", effect_key", coverage: u + ", from_at, until_at",
};
const pointers = ["sync_job_active_unit_fk", "sync_job_dispatch_fk"];
const expectedFKs = {
  sync_connection_account_fk: ['owner_id, account_row_id, github_subject', '"Account"', '"userId", id, "accountId"'],
  sync_selection_connection_fk: [c, "sync_connection", c],
  sync_job_connection_fk: [c, "sync_connection", c],
  sync_job_active_unit_fk: [j + ", active_unit_id", "sync_unit", u],
  sync_job_dispatch_fk: [j + ", dispatch_id", "sync_dispatch", j + ", dispatch_id"],
  sync_unit_job_fk: [j, "sync_job", j],
  sync_unit_selection_fk: [c + ", selection_id", "sync_selection", c + ", selection_id"],
  sync_dispatch_job_fk: [j, "sync_job", j],
  sync_effect_unit_fk: [u, "sync_unit", u],
  sync_coverage_unit_fk: [u, "sync_unit", u],
};

async function catalog(db) {
  // Set search_path to the schema being inspected so references deparse identically.
  const { rows: columns } = await db.query(`
    SELECT table_name, column_name, udt_name, is_nullable, column_default, datetime_precision
    FROM information_schema.columns WHERE table_schema=current_schema()
      AND left(table_name,5)='sync_' ORDER BY table_name,ordinal_position`);
  assert.deepEqual([...new Set(columns.map(x => x.table_name))].sort(),
    tables.map(t => "sync_" + t).sort());
  for (const col of columns) {
    if (col.udt_name === "timestamptz") assert.equal(col.datetime_precision, 3);
    if (["owner_id", "connection_id", "job_id", "active_unit_id", "unit_id",
      "dispatch_id", "selection_id", "auth_generation"].includes(col.column_name)) {
      assert.equal(col.is_nullable, "NO");
      assert.equal(col.udt_name, col.column_name === "owner_id" ? "text" :
        col.column_name === "auth_generation" ? "int8" : "uuid");
    }
  }
  const { rows: constraints } = await db.query(`
    SELECT r.relname AS tbl, k.conname AS name, k.contype AS kind, k.convalidated AS valid,
      k.condeferrable AS deferrable_flag, k.condeferred AS deferred,
      k.confdeltype AS del, k.confupdtype AS upd, pg_get_constraintdef(k.oid) AS definition
    FROM pg_constraint k JOIN pg_class r ON r.oid=k.conrelid
    WHERE r.relnamespace=current_schema()::regnamespace AND left(r.relname,5)='sync_'
    ORDER BY k.conname`);
  assert.ok(constraints.every(k => k.valid));
  const byName = Object.fromEntries(constraints.map(k => [k.name, k]));
  for (const [table, key] of Object.entries(keys)) {
    assert.equal(byName[`sync_${table}_pkey`].definition, `PRIMARY KEY (${key})`);
    assert.equal(byName[`sync_${table}_finite`].kind, "c");
  }
  for (const name of ["connection_auth", "connection_success", "selection_refs", "selection_grant",
    "job_admission", "job_state", "job_lease", "job_counters", "job_error", "unit_shape",
    "unit_fixture_only", "unit_fixture_position", "dispatch_shape", "dispatch_reservation",
    "effect_fixture", "coverage_interval"]) assert.equal(byName["sync_" + name].kind, "c");
  for (const [name, [source, target, dest]] of Object.entries(expectedFKs)) {
    const fk = byName[name];
    assert.ok(fk.definition.startsWith(`FOREIGN KEY (${source}) REFERENCES ${target}(${dest})`));
    assert.equal(fk.upd, "r");
    assert.equal(fk.del, pointers.includes(name) ? "a" : "r");
    assert.equal(fk.deferrable_flag, pointers.includes(name));
    assert.equal(fk.deferred, pointers.includes(name));
  }
  const { rows: indexes } = await db.query(`
    SELECT t.relname AS tbl, r.relname AS name, i.indisunique AS is_unique,
      i.indisvalid AND i.indisready AS ready, pg_get_expr(i.indpred,i.indrelid) AS predicate,
      ARRAY(SELECT pg_get_indexdef(i.indexrelid,n,true) FROM generate_series(1,i.indnkeyatts) n) AS cols
    FROM pg_index i JOIN pg_class r ON r.oid=i.indexrelid JOIN pg_class t ON t.oid=i.indrelid
    WHERE r.relnamespace=current_schema()::regnamespace
      AND (left(t.relname,5)='sync_' OR r.relname='account_sync_identity_key')
    ORDER BY r.relname`);
  const idx = Object.fromEntries(indexes.map(i => [i.name, i]));
  assert.ok(indexes.every(i => i.ready));
  const unique = {
    account_sync_identity_key: '"userId", id, "accountId"',
    sync_connection_account_row_id_key: "account_row_id",
    sync_connection_identity_key: "owner_id, account_row_id, github_subject",
    sync_selection_binding_key: c + ", repository_ref, installation_ref",
    sync_job_request_key: c + ", request_key",
    sync_unit_partition_key: j + ", selection_id, activity_kind, partition_key",
    sync_unit_ordinal_key: j + ", ordinal",
    sync_dispatch_dispatch_id_key: "dispatch_id",
    sync_dispatch_sequence_key: j + ", sequence_no",
    sync_effect_ordinal_key: u + ", ordinal",
  };
  for (const [name, cols] of Object.entries(unique)) {
    assert.equal(idx[name].is_unique, true);
    assert.equal(idx[name].predicate, null);
    assert.equal(idx[name].cols.join(", "), cols);
  }
  assert.equal(idx.sync_unit_selection_idx.cols.join(", "), c + ", selection_id");
  const open = "(state = ANY (ARRAY['pending'::text, 'accepted'::text]))";
  for (const [name, cols, predicate, isUnique] of [
    ["sync_job_one_unfinished", c, "(state = ANY (ARRAY['queued'::text, 'running'::text, 'waiting'::text, 'paused'::text]))", true],
    ["sync_selection_one_active", c + ", repository_ref", "selected", true],
    ["sync_dispatch_one_open", j, open, true],
    ["sync_dispatch_due", "next_attempt_at, dispatch_id", open, false],
    ["sync_job_expired", "expires_at, owner_id, connection_id, job_id", "(state = 'running'::text)", false],
  ]) {
    assert.equal(idx[name].cols.join(", "), cols);
    assert.equal(idx[name].predicate, predicate);
    assert.equal(idx[name].is_unique, isUnique);
  }
  return { columns, constraints, indexes };
}

async function migrate(db, name) {
  const file = new URL("../../prisma/migrations/" + name + "/migration.sql", import.meta.url);
  await db.query(await readFile(file, "utf8"));
}

async function seedLegacy(db) {
  await db.query(`
    INSERT INTO "User"(id,name,email,"emailVerified","updatedAt")
      VALUES ('a','A','a@example.invalid',true,now()),('b','B','b@example.invalid',true,now());
    INSERT INTO "Account"(id,"userId","providerId","accountId","updatedAt")
      VALUES ('aa','a','github','101',now()),('bb','b','github','102',now());
    INSERT INTO "Source"("ownerId",id,kind) VALUES ('a','n','NOTE'),('a','r','RESOURCE');
    INSERT INTO "WorkNote"("ownerId",id,text,"occurredAt","updatedAt")
      VALUES ('a','n','synthetic',now(),now());
    INSERT INTO "LearningResource"("ownerId",id,"originalUrl",domain,type,category,"updatedAt")
      VALUES ('a','r','https://example.invalid','example.invalid','OTHER','LEARNING_MATERIAL',now());
    INSERT INTO "Story"("ownerId",id,"updatedAt") VALUES ('a','s',now());
  `);
}

async function snapshot(db) {
  const result = {};
  for (const table of ["User", "Account", "Source", "WorkNote", "LearningResource", "Story"]) {
    result[table] = (await db.query(`SELECT to_jsonb(t) AS data FROM "${table}" t ORDER BY id`)).rows;
  }
  return result;
}

// Fixed UUIDs keep negative FK cases unambiguous.
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function graph(db, n, state) {
  const job = id(n), unit = id(n + 10), dispatch = id(n + 20);
  await transaction(db, async () => {
    // Both child rows are deliberately missing at this point.
    await db.query(`INSERT INTO sync_job(owner_id,connection_id,job_id,request_key,
      fingerprint,scope_hash,admitted_generation,generation,kind,window_start,window_end,
      state,active_unit_id,dispatch_id,round_deadline)
      VALUES ('a',$1,$2,$2,decode(repeat('00',32),'hex'),decode(repeat('01',32),'hex'),
      1,1,'initial',now()-interval '1 day',now(),$3,$4,$5,now()+interval '1 hour')`,
    [id(1), job, state, unit, dispatch]);
    await db.query(`INSERT INTO sync_unit(owner_id,connection_id,job_id,unit_id,selection_id,
      activity_kind,partition_key,ordinal) VALUES ('a',$1,$2,$3,$4,'fixture','fixture',0)`,
    [id(1), job, unit, id(3)]);
    await db.query(`INSERT INTO sync_dispatch(owner_id,connection_id,job_id,dispatch_id,
      sequence_no,state,due_at,next_attempt_at) VALUES ('a',$1,$2,$3,1,$4,now(),now())`,
    [id(1), job, dispatch, state === "queued" ? "pending" : "superseded"]);
  });
}

async function exercise(db) {
  const reject = (sql, code, constraint) => assert.rejects(db.query(sql), { code, constraint });
  await reject(`INSERT INTO sync_connection(owner_id,connection_id,account_row_id,github_subject,auth_state)
    VALUES ('b','${id(1)}','aa','101','active')`, "23503", "sync_connection_account_fk");
  await db.query(`
    INSERT INTO sync_connection(owner_id,connection_id,account_row_id,github_subject,auth_state)
      VALUES ('a','${id(1)}','aa','101','active'), ('b','${id(2)}','bb','102','blocked');
    INSERT INTO sync_selection(owner_id,connection_id,selection_id,repository_ref,installation_ref,selected,grant_state)
      VALUES ('a','${id(1)}','${id(3)}','fixture','first',true,'unknown'),
             ('b','${id(2)}','${id(4)}','fixture','first',false,'unknown'),
             ('a','${id(1)}','${id(5)}','fixture','second',false,'unknown');
  `);
  await reject(`UPDATE sync_selection SET selected=true WHERE selection_id='${id(5)}'`,
    "23505", "sync_selection_one_active");
  await reject("UPDATE sync_connection SET auth_generation=0", "23514", "sync_connection_auth");
  await reject("UPDATE sync_connection SET last_full_success_at=now()", "23514", "sync_connection_success");
  await reject("UPDATE sync_selection SET repository_ref=''", "23514", "sync_selection_refs");
  await reject("UPDATE sync_selection SET grant_state='verified'", "23514", "sync_selection_grant");
  await reject("UPDATE sync_selection SET verified_at='infinity'", "23514", "sync_selection_finite");
  await reject(`UPDATE sync_selection SET connection_id='${id(2)}' WHERE selection_id='${id(5)}'`,
    "23503", "sync_selection_connection_fk");
  await graph(db, 6, "queued");
  await graph(db, 7, "failed");
  for (const state of ["queued", "waiting", "paused", "running"]) {
    const lease = state === "running" ? ", holder=gen_random_uuid(), fence=1, expires_at=now()" : "";
    await reject(`UPDATE sync_job SET state='${state}'${lease} WHERE job_id='${id(7)}'`,
      "23505", "sync_job_one_unfinished");
  }
  for (const [set, name] of [
    ["state='invented'", "state"], ["state='running'", "lease"],
    ["holder=gen_random_uuid()", "lease"], ["expires_at=now()", "lease"],
    ["error_code='unclassified'", "error"], ["round_deadline='infinity'", "finite"],
    ["fence=-1", "counters"], ["generation=0", "admission"], ["failures=4", "counters"],
  ]) await reject(`UPDATE sync_job SET ${set} WHERE job_id='${id(6)}'`, "23514", "sync_job_" + name);

  for (const [column, target, constraint] of [
    ["active_unit_id", id(17), pointers[0]], ["dispatch_id", id(27), pointers[1]],
  ]) {
    await db.query("BEGIN");
    const changed = await db.query(`UPDATE sync_job SET ${column}=$1 WHERE job_id=$2`, [target, id(6)]);
    assert.equal(changed.rowCount, 1);
    await reject("COMMIT", "23503", constraint);
    const restored = await db.query(`SELECT active_unit_id, dispatch_id FROM sync_job WHERE job_id=$1`, [id(6)]);
    assert.deepEqual(restored.rows, [{ active_unit_id: id(16), dispatch_id: id(26) }]);
  }
  await reject(`UPDATE sync_unit SET selection_id='${id(4)}' WHERE unit_id='${id(16)}'`,
    "23503", "sync_unit_selection_fk");
  await reject("UPDATE sync_unit SET activity_kind='commit'", "23514", "sync_unit_fixture_only");
  await reject("UPDATE sync_unit SET done=true", "23514", "sync_unit_fixture_position");
  await reject("UPDATE sync_unit SET checkpoint_version=2", "23514", "sync_unit_shape");
  await reject("UPDATE sync_dispatch SET relay_version=-1", "23514", "sync_dispatch_shape");
  await reject("UPDATE sync_dispatch SET relay_holder=gen_random_uuid()", "23514", "sync_dispatch_reservation");
  const extra = `INSERT INTO sync_dispatch(owner_id,connection_id,job_id,dispatch_id,
    sequence_no,state,due_at,next_attempt_at) VALUES ('a','${id(1)}','${id(6)}','${id(36)}',2,`;
  await reject(extra + "'pending',now(),now())",
    "23505", "sync_dispatch_one_open");
  await db.query(extra + "'consumed',now(),now())");
  await reject(`UPDATE sync_dispatch SET dispatch_id='${id(27)}' WHERE dispatch_id='${id(36)}'`,
    "23505", "sync_dispatch_dispatch_id_key");
  await db.query(`UPDATE sync_dispatch SET accepted_at=now(),state='accepted' WHERE dispatch_id='${id(26)}'`);
  await reject(`UPDATE sync_dispatch SET state='pending' WHERE dispatch_id='${id(36)}'`,
    "23505", "sync_dispatch_one_open");
  await db.query(`
    INSERT INTO sync_effect(owner_id,connection_id,job_id,unit_id,effect_key,page_revision,ordinal,synthetic_value)
      SELECT 'a','${id(1)}','${id(6)}','${id(16)}',n::text,1,n,n FROM generate_series(1,10) n;
    INSERT INTO sync_coverage(owner_id,connection_id,job_id,unit_id,from_at,until_at,proven_revision)
      VALUES ('a','${id(1)}','${id(6)}','${id(16)}',now()-interval '1 hour',now(),1);
  `);
  await reject("UPDATE sync_effect SET page_revision=2", "23514", "sync_effect_fixture");
  await reject("UPDATE sync_coverage SET until_at=from_at", "23514", "sync_coverage_interval");
  await reject(`UPDATE sync_effect SET unit_id='${id(17)}'`, "23503", "sync_effect_unit_fk");
  await reject(`UPDATE sync_coverage SET job_id='${id(7)}'`, "23503", "sync_coverage_unit_fk");
  await assert.rejects(db.query("INSERT INTO sync_effect SELECT * FROM sync_effect LIMIT 1"),
    { code: "23505" });
}

async function erasure(db, peer) {
  // Fixture SQL only. No application command or worker is connected.
  await db.query(`UPDATE sync_job SET state='running',fence=1,holder=gen_random_uuid(),
    expires_at=now()+interval '1 minute' WHERE state='queued'`);
  for (const sql of [`DELETE FROM "Account" WHERE id='aa'`, `DELETE FROM "User" WHERE id='a'`])
    await assert.rejects(db.query(sql), { code: "23503", constraint: "sync_connection_account_fk" });
  await db.query(`UPDATE "Account" SET "credentialEpoch"="credentialEpoch"+1 WHERE id='aa'`);
  assert.equal((await db.query("SELECT auth_generation FROM sync_connection WHERE owner_id='a'")).rows[0].auth_generation, "1");

  async function fence(deleting) {
    await db.query(`SELECT id FROM "User" WHERE id='a' FOR UPDATE`);
    await db.query(`SELECT id FROM "Account" WHERE id='aa' FOR UPDATE`);
    await db.query("SELECT 1 FROM sync_connection WHERE owner_id='a' FOR UPDATE");
    if (deleting) await db.query(`UPDATE "User" SET "disabledAt"=now() WHERE id='a'`);
    await db.query(`UPDATE "Account" SET "accessToken"=NULL,"refreshToken"=NULL,
      "accessTokenExpiresAt"=NULL,"refreshTokenExpiresAt"=NULL,
      "credentialEpoch"="credentialEpoch"+1 WHERE id='aa'`);
    await db.query(`UPDATE sync_connection SET auth_generation=auth_generation+1,
      auth_state='disconnected' WHERE owner_id='a'`);
    await db.query(`UPDATE sync_job SET state='paused',fence=fence+1,holder=NULL,expires_at=NULL
      WHERE owner_id='a' AND state IN ('queued','running','waiting')`);
    await db.query(`UPDATE sync_dispatch SET state='superseded',relay_holder=NULL,relay_until=NULL
      WHERE owner_id='a'`);
  }

  // Roll back a deletion rehearsal while the job is live, then test ordinary disconnect.
  async function purge() {
    await fence(true);
    await assert.rejects(peer.query(`SELECT 1 FROM dp_upgrade_3c0c4.sync_connection
      WHERE owner_id='a' FOR KEY SHARE NOWAIT`), { code: "55P03" });
    assert.equal((await db.query("SELECT 1 FROM sync_job WHERE owner_id='a' AND state='paused' AND fence=2")).rowCount, 1);
    for (const table of ["coverage", "effect", "unit", "dispatch", "job", "selection", "connection"])
      await db.query(`DELETE FROM sync_${table} WHERE owner_id='a'`);
    await db.query(`DELETE FROM "Story" WHERE "ownerId"='a'`);
    await db.query(`DELETE FROM "User" WHERE id='a'`);
  }

  await db.query("BEGIN");
  await purge();
  await db.query("ROLLBACK");
  assert.equal((await db.query("SELECT 1 FROM sync_job WHERE state='running'")).rowCount, 1);
  await transaction(db, () => fence(false));
  assert.equal((await db.query("SELECT 1 FROM sync_effect")).rowCount, 10);
  assert.equal((await db.query(`SELECT 1 FROM "Account" WHERE id='aa'`)).rowCount, 1);
  assert.equal((await db.query(`SELECT 1 FROM sync_job j JOIN sync_connection c USING(owner_id,connection_id)
    WHERE j.owner_id='a' AND j.state='running' AND j.fence=1 AND j.generation=c.auth_generation`)).rowCount, 0);
  await transaction(db, purge);
  await assert.rejects(db.query(`INSERT INTO sync_selection(owner_id,connection_id,selection_id,
    repository_ref,installation_ref,grant_state) VALUES ('a','${id(1)}','${id(8)}','fixture','late','unknown')`),
  { code: "23503", constraint: "sync_selection_connection_fk" });
  for (const table of tables)
    assert.equal((await db.query(`SELECT 1 FROM sync_${table} WHERE owner_id='a'`)).rowCount, 0);
  assert.equal((await db.query(`SELECT 1 FROM "Account" WHERE id='aa'`)).rowCount, 0);
  assert.equal((await db.query(`SELECT 1 FROM "Source" WHERE "ownerId"='a'`)).rowCount, 0);
  assert.equal((await db.query("SELECT 1 FROM sync_connection WHERE owner_id='b'")).rowCount, 1);
}


test("3C.0C.4 clean and upgraded execution schema on disposable PostgreSQL 17", async () => {
  let stage = "CI guard";
  try {
    await disposable(async (db, peer) => {
      stage = "clean migration and catalog";
      await db.query("SET search_path TO public");
      assert.equal((await db.query(`SELECT 1 FROM public._prisma_migrations
        WHERE migration_name=$1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL`,
      [migrations.at(-1)])).rowCount, 1);
      const clean = await catalog(db);

      // Fail on collision. No public fallback. The job's container owns teardown.
      stage = "isolated migration replay and fixtures";
      await db.query("CREATE SCHEMA dp_upgrade_3c0c4");
      await db.query("SET search_path TO dp_upgrade_3c0c4");
      assert.equal((await db.query("SELECT current_schema() AS s")).rows[0].s, "dp_upgrade_3c0c4");
      for (const name of migrations.slice(0, -1)) await migrate(db, name);
      await seedLegacy(db);
      const before = await snapshot(db);
      stage = "upgrade and legacy preservation";
      await migrate(db, migrations.at(-1));
      assert.deepEqual(await snapshot(db), before);
      for (const t of tables) assert.equal((await db.query(`SELECT 1 FROM sync_${t}`)).rowCount, 0);
      stage = "catalog parity";
      assert.deepEqual(await catalog(db), clean);
      stage = "capture history";
      await db.query(`UPDATE "LearningResource" SET status='STUDIED' WHERE id='r'`);
      assert.equal((await db.query(`SELECT 1 FROM "LearningStatusChange"
        WHERE "previousStatus"='SAVED' AND "newStatus"='STUDIED'`)).rowCount, 1);
      stage = "ownership, cycles, partial uniqueness and row checks";
      await exercise(db);
      stage = "disconnect, exclusion, rollback and erasure";
      await erasure(db, peer);
      stage = "guard cleanup";
    });
  } catch (error) {
    const code = /^[0-9A-Z]{5}$/.test(error?.code) ? error.code : "check failed";
    const line = error?.stack?.match(/schema\.mjs:(\d+)/)?.[1] ?? "unknown";
    throw new Error(`${stage} at schema.mjs line ${line} (${code})`);
  }
});

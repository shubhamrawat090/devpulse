import { Client } from "pg";

export function allowed(env) {
  return env.GITHUB_ACTIONS === "true" && env.CI === "true" &&
    env.GITHUB_REPOSITORY === "shubhamrawat090/devpulse" &&
    env.GITHUB_JOB === "verify" && env.RUNNER_ENVIRONMENT === "github-hosted" &&
    env.DEVPULSE_SYNTHETIC === "disposable-actions-postgres17" &&
    /^[a-f0-9]{64}$/.test(env.SERVICE_CONTAINER ?? "") &&
    /^\d{18,20}$/.test(env.DEVPULSE_CLUSTER ?? "") &&
    !Object.keys(env).some(k => /^(PG|DATABASE_URL$|DIRECT_URL$)/i.test(k));
}

export async function transaction(db, work) {
  await db.query("BEGIN");
  try {
    const value = await work();
    await db.query("COMMIT");
    return value;
  } catch (error) {
    try {
      await db.query("ROLLBACK");
    } catch (rollback) {
      throw new AggregateError([error, rollback], "Transaction and rollback both failed");
    }
    throw error;
  }
}

const namespace = "SELECT oid FROM pg_namespace WHERE nspname = 'dp_synthetic_3c0a'";

// Snapshot object identities before handing either client to the test. Include
// implicit indexes and row types, plus non-table objects bound to the schema.
async function inventory(db, oid) {
  const { rows: [row] } = await db.query(`
    SELECT n.nspowner = current_user::regrole AS owned,
      NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace=n.oid
        AND relowner<>n.nspowner) AS relations_owned,
      NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace=n.oid
        AND relkind NOT IN ('r','i')) AS expected_kinds,
      ARRAY(SELECT relname::text FROM pg_class WHERE relnamespace=n.oid
        AND relkind='r' AND relowner=n.nspowner ORDER BY relname)
        = ARRAY['connection','effect','job']::text[] AS expected_tables,
      ARRAY(SELECT object_id FROM (
        SELECT 'relation:' || oid || ':' || relname || ':' || relowner AS object_id
          FROM pg_class WHERE relnamespace=n.oid
        UNION ALL SELECT 'type:' || oid FROM pg_type WHERE typnamespace=n.oid
        UNION ALL SELECT 'constraint:' || oid FROM pg_constraint WHERE connamespace=n.oid
        UNION ALL SELECT 'trigger:' || t.oid FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
          WHERE c.relnamespace=n.oid
        UNION ALL SELECT classid::text || ':' || objid FROM pg_depend
          WHERE refclassid='pg_namespace'::regclass AND refobjid=n.oid
      ) objects ORDER BY object_id) AS objects
    FROM pg_namespace n WHERE n.oid=$1 AND n.nspname='dp_synthetic_3c0a'
  `, [oid]);
  if (!row?.owned) throw new Error("Synthetic schema missing or owner changed");
  if (!row.relations_owned) throw new Error("Synthetic relation owner differs from schema owner");
  if (!row.expected_kinds) throw new Error("Unexpected synthetic relation type, expected ordinary tables and indexes only");
  if (!row.expected_tables) throw new Error("Expected exactly the ordinary tables connection, effect and job");
  return row.objects;
}

async function setup(db) {
  return transaction(db, async () => {
    if ((await db.query(namespace)).rowCount) throw new Error("Namespace occupied");
    await db.query(`
      CREATE SCHEMA dp_synthetic_3c0a;
      CREATE TABLE dp_synthetic_3c0a.connection (
        owner text PRIMARY KEY CHECK (owner IN ('alpha','beta')),
        generation integer NOT NULL DEFAULT 1
      );
      INSERT INTO dp_synthetic_3c0a.connection(owner) VALUES ('alpha'), ('beta');
      CREATE TABLE dp_synthetic_3c0a.job (
        owner text REFERENCES dp_synthetic_3c0a.connection,
        id text NOT NULL, generation integer NOT NULL,
        dispatch text UNIQUE NOT NULL,
        intent text NOT NULL DEFAULT 'pending' CHECK (intent IN ('pending','accepted')),
        state text NOT NULL DEFAULT 'queued'
          CHECK (state IN ('queued','running','completed','cancelled','failed')),
        fence integer NOT NULL DEFAULT 0, expires timestamptz,
        page integer NOT NULL DEFAULT 0 CHECK (page BETWEEN 0 AND 4),
        failures integer NOT NULL DEFAULT 0,
        PRIMARY KEY (owner,id),
        CHECK ((page=4) = (state='completed'))
      );
      CREATE TABLE dp_synthetic_3c0a.effect (
        owner text, job text, ordinal integer CHECK (ordinal BETWEEN 1 AND 40),
        PRIMARY KEY (owner,job,ordinal),
        FOREIGN KEY (owner,job) REFERENCES dp_synthetic_3c0a.job
      )
    `);
    const oid = (await db.query(namespace)).rows[0].oid;
    return { oid, objects: await inventory(db, oid) };
  });
}

async function cleanup(db, { oid, objects }) {
  await transaction(db, async () => {
    await db.query("SET LOCAL search_path TO pg_catalog");
    if ((await db.query(namespace)).rows[0]?.oid !== oid) throw new Error("Namespace changed");
    await db.query(`LOCK TABLE ONLY dp_synthetic_3c0a.connection, ONLY dp_synthetic_3c0a.job,
      ONLY dp_synthetic_3c0a.effect IN ACCESS EXCLUSIVE MODE`);
    const current = await inventory(db, oid);
    if (current.length !== objects.length || current.some((id, i) => id !== objects[i]))
      throw new Error("Synthetic schema contents changed");
    await db.query(`
      DROP TABLE dp_synthetic_3c0a.effect;
      DROP TABLE dp_synthetic_3c0a.job;
      DROP TABLE dp_synthetic_3c0a.connection;
      DROP SCHEMA dp_synthetic_3c0a RESTRICT
    `);
  });
  if ((await db.query(namespace)).rowCount) throw new Error("Cleanup incomplete");
}

export async function disposable(run) {
  if (!allowed(process.env)) throw new Error("Disposable CI guard missing");
  const clients = [];
  let connectionError;
  const failures = [];
  try {
    for (let i = 0; i < 2; i++) {
      const db = new Client({
        host: "127.0.0.1", port: 5432, database: "postgres", user: "postgres",
        connectionTimeoutMillis: 5000, statement_timeout: 5000,
        options: "-c search_path=pg_catalog -c lock_timeout=3000 -c idle_in_transaction_session_timeout=10000",
      });
      db.on("error", error => { connectionError ??= error; });
      clients.push(db);
      await db.connect();
      const result = await db.query(`
        SELECT system_identifier::text AS cluster FROM pg_control_system()
        WHERE current_database()='postgres' AND current_user='postgres'
          AND current_setting('server_version_num')::int / 10000 = 17
      `);
      if (result.rows[0]?.cluster !== process.env.DEVPULSE_CLUSTER) throw new Error("Wrong cluster");
    }
    const snapshot = await setup(clients[0]);
    try {
      await run(...clients);
    } catch (error) {
      failures.push(error);
    }
    await cleanup(clients[1], snapshot);
  } catch (error) {
    failures.push(error);
  } finally {
    const results = await Promise.allSettled(clients.map(async db => db.end()));
    for (const result of results) if (result.status === "rejected") failures.push(result.reason);
  }
  if (connectionError) failures.push(new Error("PostgreSQL client connection lost", { cause: connectionError }));
  if (failures.length === 1) throw failures[0];
  if (failures.length) throw new AggregateError(failures, "Multiple disposable harness failures");
}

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
    await db.query("ROLLBACK");
    throw error;
  }
}

const namespace = "SELECT oid FROM pg_namespace WHERE nspname = 'dp_synthetic_3c0a'";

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
    return (await db.query(namespace)).rows[0].oid;
  });
}

async function cleanup(db, oid) {
  await transaction(db, async () => {
    if ((await db.query(namespace)).rows[0]?.oid !== oid) throw new Error("Namespace changed");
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
  let disconnected = false;
  try {
    for (let i = 0; i < 2; i++) {
      const db = new Client({
        host: "127.0.0.1", port: 5432, database: "postgres", user: "postgres",
        connectionTimeoutMillis: 5000, statement_timeout: 5000,
        options: "-c search_path=pg_catalog -c lock_timeout=3000 -c idle_in_transaction_session_timeout=10000",
      });
      db.on("error", () => { disconnected = true; });
      clients.push(db);
      await db.connect();
      const result = await db.query(`
        SELECT system_identifier::text AS cluster FROM pg_control_system()
        WHERE current_database()='postgres' AND current_user='postgres'
          AND current_setting('server_version_num')::int / 10000 = 17
      `);
      if (result.rows[0]?.cluster !== process.env.DEVPULSE_CLUSTER) throw new Error("Wrong cluster");
    }
    const oid = await setup(clients[0]);
    try {
      await run(...clients);
    } finally {
      await cleanup(clients[1], oid);
    }
    if (disconnected) throw new Error("Connection lost");
  } finally {
    await Promise.all(clients.map(db => db.end()));
  }
}

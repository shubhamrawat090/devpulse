import { transaction } from "./disposable.mjs";

// One synthetic connection per owner. Serialize generation changes with claims and commits.
async function authorized(db, job, work) {
  return transaction(db, async () => {
    const current = await db.query(`
      SELECT generation FROM dp_synthetic_3c0a.connection
      WHERE owner=$1 AND generation=$2 FOR SHARE
    `, [job.owner, job.generation]);
    if (!current.rowCount) return null;
    return work();
  });
}

const identity = j => [j.owner, j.id, j.generation, j.dispatch];

export function enqueue(db, job) {
  return authorized(db, job, async () => {
    const result = await db.query(`
      INSERT INTO dp_synthetic_3c0a.job(owner,id,generation,dispatch)
      VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING
    `, identity(job));
    return result.rowCount;
  });
}

export async function inspect(db, owner, id) {
  const result = await db.query(`
    SELECT j.*, j.generation<>c.generation AS revoked,
      (j.generation=c.generation AND j.state='running'
        AND j.expires>clock_timestamp()) AS lease_executable,
      (SELECT count(*)::int FROM dp_synthetic_3c0a.effect e
      WHERE e.owner=j.owner AND e.job=j.id) AS effects
    FROM dp_synthetic_3c0a.job j JOIN dp_synthetic_3c0a.connection c ON c.owner=j.owner
    WHERE j.owner=$1 AND j.id=$2
  `, [owner, id]);
  return result.rows[0];
}

// Simulated delivery. Acceptance and lease acquisition happen in one conditional write.
export function claim(db, job) {
  return authorized(db, job, async () => {
    const result = await db.query(`
      UPDATE dp_synthetic_3c0a.job SET intent='accepted', state='running',
        fence=fence+1, expires=clock_timestamp()+interval '60 seconds'
      WHERE owner=$1 AND id=$2 AND generation=$3 AND dispatch=$4
        AND fence=$5 AND page=$6
        AND (state='queued' OR (state='running' AND expires<=clock_timestamp()))
      RETURNING *
    `, [...identity(job), job.fence, job.page]);
    return result.rows[0] ?? null;
  });
}

const guard = `owner=$1 AND id=$2 AND generation=$3 AND dispatch=$4
  AND fence=$5 AND page=$6 AND state='running' AND expires>clock_timestamp()`;

export const halfway = new Error("Injected halfway failure");

export function transition(db, lease, action = "page") {
  const args = [...identity(lease), lease.fence, lease.page];
  return authorized(db, lease, async () => {
    const locked = await db.query(`SELECT id FROM dp_synthetic_3c0a.job WHERE ${guard} FOR UPDATE`, args);
    if (!locked.rowCount) return null;

    if (action === "page" || action === "rollback") {
      // Deterministic ordinals. A duplicate insert fails instead of masking a replay bug.
      for (const offset of [1, 6]) {
        const first = lease.page * 10 + offset;
        await db.query(`
          INSERT INTO dp_synthetic_3c0a.effect(owner,job,ordinal)
          SELECT $1,$2,generate_series($3::int,$3::int+4)
        `, [lease.owner, lease.id, first]);
        if (action === "rollback") throw halfway;
      }
    }

    // All fragments are fixed harness constants. Recheck expiry after inserting effects.
    const change = {
      page: "page=page+1, state=CASE WHEN page=3 THEN 'completed' ELSE state END",
      expire: "expires=clock_timestamp()-interval '1 second'",
      cancel: "state='cancelled'",
      failure: `failures=failures+1, expires=NULL,
        state=CASE WHEN failures+1>=3 THEN 'failed' ELSE 'queued' END`,
    }[action];
    if (typeof change !== "string") throw new Error("Invalid transition");
    const updated = await db.query(`
      UPDATE dp_synthetic_3c0a.job SET ${change} WHERE ${guard} RETURNING *
    `, args);
    if (!updated.rowCount) throw new Error("Lease lost during transaction");
    return updated.rows[0];
  });
}

export async function revoke(db, owner, generation) {
  const result = await db.query(`
    UPDATE dp_synthetic_3c0a.connection SET generation=generation+1
    WHERE owner=$1 AND generation=$2
  `, [owner, generation]);
  return result.rowCount;
}

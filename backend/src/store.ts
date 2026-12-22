import lockfile from "proper-lockfile";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { readFile, writeFile, rename, readdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Job } from "../../packages/shared";
import { data, dbUrl, local, log } from "./config";
import { jobs } from "./schema";
export const pool = new pg.Pool({ connectionString: dbUrl, connectionTimeoutMillis: 15000, max: 6 });
pool.on("error", (error) => log.warn({type:error.name}, "Idle database connection dropped"));
const orm = drizzle(pool);
const file = (id: string) => path.join(data, id, "job.json");
async function save(j: Job) {
  const tmp = file(j.id) + randomUUID();
  await writeFile(tmp, JSON.stringify(j));
  await rename(tmp, file(j.id));
}
export async function create(j: Job) {
  if (local) return save(j);
  await orm.insert(jobs).values({ id: j.id, owner: j.owner, body: j });
}
export async function get(id: string): Promise<Job | undefined> {
  if (local) {
    try {
      return JSON.parse(await readFile(file(id), "utf8"));
    } catch {
      return undefined;
    }
  }
  return (await orm.select().from(jobs).where(eq(jobs.id, id)))[0]?.body;
}
export async function list(owner?: string): Promise<Job[]> {
  if (local) {
    const rows = await Promise.all((await readdir(data)).map(get));
    return rows.filter((j): j is Job => !!j && (!owner || j.owner === owner));
  }
  if (!owner) throw Error("Owner required");
  return (await orm.select().from(jobs).where(eq(jobs.owner, owner))).map(
    (r) => r.body,
  );
}
export async function update(j: Job, from: Job["state"][], token?: string) {
  if (local) {
    const release = await lockfile.lock(file(j.id), {
      retries: { retries: 12, minTimeout: 10, maxTimeout: 100 },
    });
    try {
      const current = await get(j.id);
      if (!current || !from.includes(current.state)) return false;
      await save(j);
      return true;
    } finally {
      await release();
    }
  }
  const r = await pool.query(
    "UPDATE jobs SET body=jsonb_set($1::jsonb,'{owner}',to_jsonb(owner)) || CASE WHEN body ? 'expiresAt' THEN jsonb_build_object('expiresAt',body->'expiresAt') ELSE '{}'::jsonb END,lease=now()+interval '2 minutes' WHERE id=$2 AND body->>'state'=ANY($3) AND ($4::uuid IS NULL OR token=$4)",
    [j, j.id, from, token || null],
  );
  return !!r.rowCount;
}
export async function claim() {
  const token = randomUUID();
  if (local) {
    const j = (await list())
      .filter((j) => j.state === "queued")
      .sort((a, b) => a.created - b.created)[0];
    if (!j) return;
    j.state = "processing";
    if (await update(j, ["queued"])) return { j, token };
    return;
  }
  const r = await pool.query(
    `WITH candidate AS (SELECT id FROM jobs WHERE body->>'state'='queued' OR (body->>'state'='processing' AND lease<now()) ORDER BY body->>'created' FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE jobs SET token=$1,lease=now()+interval '2 minutes',body=jsonb_set(body,'{state}','"processing"') FROM candidate WHERE jobs.id=candidate.id RETURNING jobs.body`,
    [token],
  );
  if (r.rowCount) return { j: r.rows[0].body as Job, token };
}

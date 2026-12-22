import { rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { data, local, log } from "./config";
import { pool, list, update } from "./store";
import * as media from "./cloud";
import type { Job } from "../../packages/shared";

export const day = 86400000;
export function expired(job: Job, now = Date.now()) {
  return typeof job.expiresAt === "number" && job.expiresAt <= now;
}
export const visible = (job: Job) => job.state !== "deleting" && !expired(job);
const idle: Job["state"][] = ["ready", "failed", "complete", "cancelled"];

// Atomically retire the project before touching storage. Concurrent starts
// and ownership transfers must not be able to revive a retired project.
export async function retire(job: Job, owner: string) {
  if (job.owner !== owner || !idle.includes(job.state)) return false;
  if (local) return update({ ...job, state: "deleting" }, idle);
  const r = await pool.query(
    `UPDATE jobs SET body=jsonb_set(body,'{state}','"deleting"'),lease=NULL
    WHERE id=$1 AND owner=$2 AND body->>'state'=ANY($3)`,
    [job.id, owner, idle],
  );
  return r.rowCount === 1;
}

async function purge(job: Job) {
  const id = z.uuid().parse(job.id);
  if (job.state !== "deleting") throw Error("Project is still active");
  if (job.cloud) {
    if (!media.enabled) throw Error("Cloud storage unavailable");
    const assets = [job.cloud.source, ...Object.values(job.cloud.files)];
    if (assets.some((asset) => !asset.id.startsWith("slicrr/" + id + "/")))
      throw Error("Unexpected asset prefix");
    if (!(await media.remove(assets)))
      throw Error("Storage cleanup incomplete");
  }
  await rm(path.join(data, id), { recursive: true, force: true });
  if (!local)
    await pool.query(
      "DELETE FROM jobs WHERE id=$1 AND body->>'state'='deleting'",
      [id],
    );
}

async function sweep() {
  let pending: Job[];
  if (local) {
    pending = [];
    for (const job of await list()) {
      if (
        job.state === "deleting" ||
        (expired(job) && (await retire(job, job.owner)))
      )
        pending.push({ ...job, state: "deleting" });
    }
  } else {
    // Legacy rows have no expiresAt. Never derive their expiry from creation time.
    await pool.query(
      `UPDATE jobs SET body=jsonb_set(body,'{state}','"deleting"'),lease=NULL
      WHERE body->>'state'=ANY($1) AND jsonb_typeof(body->'expiresAt')='number'
      AND (body->>'expiresAt')::bigint <= $2`,
      [idle, Date.now()],
    );
    const { rows } = await pool.query(`WITH batch AS (
      SELECT id FROM jobs WHERE id::text=body->>'id' AND body->>'state'='deleting' AND (lease IS NULL OR lease<now())
      ORDER BY lease NULLS FIRST LIMIT 25 FOR UPDATE SKIP LOCKED)
      UPDATE jobs SET lease=now()+interval '15 minutes' FROM batch
      WHERE jobs.id=batch.id RETURNING jobs.body`);
    pending = rows.map((row) => row.body);
  }
  for (const job of pending) {
    try {
      await purge(job);
    } catch {
      log.warn({ id: job.id }, "Project cleanup pending retry");
    }
  }
}

// Coalesce concurrent requests and retry durable pending rows on restart.
let running = false,
  repeat = false;
export async function cleanup() {
  if (running) {
    repeat = true;
    return;
  }
  running = true;
  try {
    do {
      repeat = false;
      await sweep();
    } while (repeat);
  } catch {
    log.warn("Storage sweep failed, will retry");
  } finally {
    running = false;
  }
}

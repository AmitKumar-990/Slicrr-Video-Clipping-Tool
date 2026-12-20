import { pool } from "./store";
import { dbUrl } from "./config";
if (!dbUrl) throw Error("Set DATABASE_URL to run a storage report");
try {
  // Aggregate only. Never include owner IDs, filenames, signed URLs or credentials.
  const { rows } = await pool.query(`
    WITH projects AS (
      SELECT body->>'state' AS state,
        (body->'video'->>'size')::bigint AS source_bytes,
        CASE WHEN (body->>'created')::bigint < extract(epoch from now()-interval '7 days')*1000
          THEN 'over 7 days' ELSE 'up to 7 days' END AS age,
        body->'cloud'->'files' AS files
      FROM jobs WHERE body->'cloud'->'source' IS NOT NULL
    )
    SELECT age, state, count(*) AS projects, sum(source_bytes) AS source_bytes,
      sum(n) AS exports_and_thumbnails, coalesce(sum(bytes),0) AS known_export_bytes,
      sum(missing) AS exports_without_size
    FROM projects CROSS JOIN LATERAL (
      SELECT count(*) AS n, sum((value->>'bytes')::bigint) AS bytes,
        count(*) FILTER (WHERE value->>'bytes' IS NULL) AS missing
      FROM jsonb_each(files)
    ) AS totals GROUP BY age,state ORDER BY age,state`);
  console.table(rows);
} finally {
  await pool.end();
}

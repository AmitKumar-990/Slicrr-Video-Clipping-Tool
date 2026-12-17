import { readFile } from "node:fs/promises";
import pg from "pg";
import { dbUrl } from "./config";
if (!dbUrl) throw Error("Set DATABASE_URL before running migrations");

import { pool } from "./store"
import { auth } from "./auth"
import { getMigrations } from "better-auth/db/migration"

try {
  if (!auth) {
    throw Error("PostgreSQL required")
  }

  await pool.query(
    await readFile(
      "backend/migrations/0001_jobs.sql",
      "utf8"
    )
  )

  const plan = await getMigrations(auth.options)

  await plan.runMigrations()

  console.log("Accounts ready")
} finally {
  await pool.end()
}

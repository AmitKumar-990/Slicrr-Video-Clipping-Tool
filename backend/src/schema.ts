import { pgTable, uuid, jsonb, timestamp, index } from "drizzle-orm/pg-core";
import type { Job } from "../../packages/shared";
export const jobs = pgTable(
  "jobs",
  {
    id: uuid().primaryKey(),
    owner: uuid().notNull(),
    body: jsonb().$type<Job>().notNull(),
    lease: timestamp({ withTimezone: true }),
    token: uuid(),
  },
  (t) => [index("jobs_owner").on(t.owner)],
);

CREATE TABLE IF NOT EXISTS jobs (id uuid PRIMARY KEY, owner uuid NOT NULL, body jsonb NOT NULL, lease timestamptz, token uuid);
CREATE INDEX IF NOT EXISTS jobs_owner ON jobs(owner);
CREATE INDEX IF NOT EXISTS jobs_queue ON jobs ((body->>'state'),lease);

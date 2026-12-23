-- Schema for the team schedule board (same tables as v1.2/team/team_server.py).
-- Apply with: npx wrangler d1 execute jishiguanli --local --file=schema.sql
--             npx wrangler d1 execute jishiguanli --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS board (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  rev INTEGER NOT NULL,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS versions (
  seq INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  object_id TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS by_object ON versions (kind, object_id, seq);

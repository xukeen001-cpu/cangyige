ALTER TABLE redemption_codes ADD COLUMN note TEXT;

CREATE TABLE IF NOT EXISTS redemption_admins (
  user_id_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS redemption_admins_last_seen_idx
ON redemption_admins (last_seen_at DESC);

PRAGMA optimize;

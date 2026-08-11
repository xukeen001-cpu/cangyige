CREATE TABLE IF NOT EXISTS chart_records (
  id TEXT PRIMARY KEY,
  access_token_hash TEXT NOT NULL UNIQUE,
  chart_fingerprint TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  birth_time TEXT NOT NULL,
  birth_location TEXT NOT NULL,
  timezone TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  use_true_solar_time INTEGER NOT NULL CHECK (use_true_solar_time IN (0, 1)),
  chart_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS chart_records_expiry_idx
ON chart_records (expires_at);

ALTER TABLE redemption_codes
ADD COLUMN chart_id TEXT REFERENCES chart_records(id);

CREATE INDEX IF NOT EXISTS redemption_codes_chart_idx
ON redemption_codes (chart_id);

ALTER TABLE report_sessions
ADD COLUMN chart_id TEXT REFERENCES chart_records(id);

CREATE INDEX IF NOT EXISTS report_sessions_chart_idx
ON report_sessions (chart_id);

CREATE TABLE IF NOT EXISTS book_reports (
  id TEXT PRIMARY KEY,
  redemption_id TEXT NOT NULL UNIQUE,
  chart_id TEXT NOT NULL,
  chart_fingerprint TEXT NOT NULL,
  rule_version TEXT NOT NULL,
  report_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (redemption_id) REFERENCES redemption_codes(id),
  FOREIGN KEY (chart_id) REFERENCES chart_records(id)
);

CREATE INDEX IF NOT EXISTS book_reports_chart_idx
ON book_reports (chart_id);

PRAGMA optimize;

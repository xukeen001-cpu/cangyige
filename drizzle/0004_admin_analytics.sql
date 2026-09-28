CREATE TABLE IF NOT EXISTS analytics_events (
 id TEXT PRIMARY KEY,
 event_name TEXT NOT NULL CHECK(event_name IN ('website_visit','start_bazi','complete_bazi','view_result','click_line','click_ai_report','click_human_consult')),
 visitor_id TEXT NOT NULL,
 session_id TEXT NOT NULL,
 occurred_at TEXT NOT NULL,
 landing_page TEXT NOT NULL,
 referrer TEXT NOT NULL,
 source TEXT NOT NULL,
 medium TEXT NOT NULL,
 campaign TEXT NOT NULL,
 content TEXT NOT NULL,
 device TEXT NOT NULL CHECK(device IN ('mobile','tablet','desktop'))
);
CREATE INDEX IF NOT EXISTS analytics_time_idx ON analytics_events(occurred_at);
CREATE INDEX IF NOT EXISTS analytics_session_event_idx ON analytics_events(session_id,event_name,occurred_at);
CREATE TABLE IF NOT EXISTS admin_rate_limits (
 bucket TEXT PRIMARY KEY,
 attempts INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_rate_expiry_idx ON admin_rate_limits(expires_at);
PRAGMA optimize;
ALTER TABLE redemption_codes ADD COLUMN claim_id TEXT;

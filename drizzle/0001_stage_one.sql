CREATE TABLE IF NOT EXISTS line_conversations (
  line_user_hash TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'bot' CHECK (mode IN ('bot', 'human')),
  reason TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_reference TEXT,
  product TEXT NOT NULL CHECK (product IN ('book399', 'consultation3600')),
  amount_twd INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment', 'payment_review', 'confirmed', 'code_issued', 'redeemed', 'cancelled')),
  payment_last5 TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS redemption_codes (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  code_hash TEXT NOT NULL UNIQUE,
  code_last4 TEXT NOT NULL,
  product TEXT NOT NULL DEFAULT 'book399' CHECK (product IN ('book399')),
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'redeemed', 'revoked')),
  created_at TEXT NOT NULL,
  redeemed_at TEXT,
  revoked_at TEXT,
  FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE INDEX IF NOT EXISTS redemption_status_created_idx ON redemption_codes (status, created_at DESC);

CREATE TABLE IF NOT EXISTS report_sessions (
  id TEXT PRIMARY KEY,
  redemption_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_used_at TEXT,
  FOREIGN KEY (redemption_id) REFERENCES redemption_codes(id)
);

CREATE INDEX IF NOT EXISTS report_sessions_expiry_idx ON report_sessions (expires_at);

CREATE TABLE IF NOT EXISTS appointment_requests (
  id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,
  preferred_slots TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_line_contact' CHECK (status IN ('awaiting_line_contact', 'payment_review', 'confirmed', 'completed', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS appointments_status_created_idx ON appointment_requests (status, created_at DESC);


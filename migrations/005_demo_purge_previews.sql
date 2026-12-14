CREATE TABLE IF NOT EXISTS demo_purge_previews (
  token_hash TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  counts_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_demo_purge_previews_expiry ON demo_purge_previews(expires_at);

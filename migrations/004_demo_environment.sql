CREATE TABLE IF NOT EXISTS demo_environment_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0, 1)),
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO demo_environment_settings (id, is_visible) VALUES (1, 1);

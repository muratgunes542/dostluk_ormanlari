ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));
ALTER TABLE schools ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));
ALTER TABLE reflections ADD COLUMN data_status TEXT NOT NULL DEFAULT 'DEMO' CHECK(data_status IN ('REAL','DEMO','SYNTHETIC','TEST'));
UPDATE reflections SET data_status=COALESCE((SELECT students.data_status FROM students WHERE students.id=reflections.student_id),'DEMO');

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  action TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs(target_type, target_id);

CREATE TABLE IF NOT EXISTS activity_plans (
  id TEXT PRIMARY KEY,
  activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE RESTRICT,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  group_id TEXT REFERENCES project_groups(id) ON DELETE SET NULL,
  teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assistant_name TEXT,
  participant_group TEXT,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PLANLANDI' CHECK(status IN ('PLANLANDI','DEVAM_EDIYOR','TAMAMLANDI','IPTAL')),
  notes TEXT,
  completion_notes TEXT,
  data_status TEXT NOT NULL DEFAULT 'DEMO' CHECK(data_status IN ('REAL','DEMO','SYNTHETIC','TEST')),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_activity_plans_time ON activity_plans(starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_activity_plans_school ON activity_plans(school_id, status);

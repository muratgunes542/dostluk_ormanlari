-- DOSTLUK ORMANLARI - SQLite / libSQL Migration 001 (Secured)
PRAGMA foreign_keys = ON;

-- 1. Schools
CREATE TABLE IF NOT EXISTS schools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Türkiye',
  ecological_region TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK(role IN ('ADMIN', 'TEACHER', 'STUDENT', 'SCHOOL_ADMIN', 'DEMO_VIEWER')) DEFAULT 'STUDENT',
  school_id TEXT REFERENCES schools(id) ON DELETE SET NULL,
  grade_level TEXT CHECK(grade_level IN ('5-6', '7-8')),
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Sessions (with hashed tokens for maximum security)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. Teachers
CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  branch TEXT NOT NULL,
  role TEXT NOT NULL,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. Project Groups
CREATE TABLE IF NOT EXISTS project_groups (
  id TEXT PRIMARY KEY,
  school_id TEXT REFERENCES schools(id) ON DELETE CASCADE,
  teacher_id TEXT REFERENCES teachers(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  grade_level TEXT NOT NULL CHECK(grade_level IN ('5-6', '7-8')),
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 6. Students
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  group_id TEXT REFERENCES project_groups(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  grade_level TEXT NOT NULL CHECK(grade_level IN ('5-6', '7-8')),
  demo_flag INTEGER DEFAULT 1,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 7. Student Participant Map (Isolated Anonymized Code Mapping)
CREATE TABLE IF NOT EXISTS student_participant_map (
  student_id TEXT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  participant_code TEXT UNIQUE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 8. Cores
CREATE TABLE IF NOT EXISTS cores (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  central_question TEXT NOT NULL,
  icon_name TEXT NOT NULL
);

-- 9. Learning Dimensions
CREATE TABLE IF NOT EXISTS learning_dimensions (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL
);

-- 10. Activities
CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  core_id TEXT REFERENCES cores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  objective TEXT NOT NULL,
  level TEXT NOT NULL CHECK(level IN ('5-6', '7-8')),
  duration_minutes INTEGER NOT NULL,
  location TEXT NOT NULL,
  initial_curiosity TEXT NOT NULL,
  safety_notes TEXT NOT NULL,
  nature_ethics TEXT NOT NULL,
  backpack_items TEXT NOT NULL,
  day_number INTEGER NOT NULL CHECK(day_number BETWEEN 1 AND 5),
  active INTEGER DEFAULT 1,
  completion_status TEXT CHECK(completion_status IN ('IN_PROGRESS', 'COMPLETED', 'COMPLETED_WITHOUT_NEW_QUESTION', 'TEACHER_REVIEW_REQUIRED')),
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 11. Activity Steps
CREATE TABLE IF NOT EXISTS activity_steps (
  id TEXT PRIMARY KEY,
  activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  cycle_stage TEXT NOT NULL
);

-- 12. Questions
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES activities(id) ON DELETE SET NULL,
  core_id TEXT REFERENCES cores(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  is_open INTEGER DEFAULT 1,
  is_researchable INTEGER DEFAULT 1,
  is_measurable INTEGER DEFAULT 1,
  teacher_score INTEGER CHECK(teacher_score BETWEEN 1 AND 4),
  teacher_feedback TEXT,
  status TEXT NOT NULL CHECK(status IN ('PENDING', 'APPROVED', 'REJECTED', 'NEEDS_REVISION', 'TRANSFERRED')) DEFAULT 'PENDING',
  transferred_to_next_research INTEGER DEFAULT 0,
  day_number INTEGER NOT NULL CHECK(day_number BETWEEN 1 AND 5),
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 13. Predictions
CREATE TABLE IF NOT EXISTS predictions (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
  question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
  prediction_text TEXT NOT NULL,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 14. Observations
CREATE TABLE IF NOT EXISTS observations (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
  core_id TEXT REFERENCES cores(id) ON DELETE CASCADE,
  observation_text TEXT NOT NULL,
  photo_url TEXT,
  latitude REAL,
  longitude REAL,
  observed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO'
);

-- 15. Measurements
CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  observation_id TEXT REFERENCES observations(id) ON DELETE CASCADE,
  variable_name TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  method TEXT NOT NULL,
  measured_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO'
);

-- 16. Rubric Scores
CREATE TABLE IF NOT EXISTS rubric_scores (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
  dimension_id TEXT REFERENCES learning_dimensions(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 4),
  teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  feedback TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 17. Reflections
CREATE TABLE IF NOT EXISTS reflections (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
  learned TEXT NOT NULL,
  uncertain TEXT NOT NULL,
  new_question TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 18. Instructor Observations
CREATE TABLE IF NOT EXISTS instructor_observations (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  activity_id TEXT REFERENCES activities(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK(day_number BETWEEN 1 AND 5),
  participation_score INTEGER NOT NULL CHECK(participation_score BETWEEN 1 AND 4),
  observation_notes TEXT NOT NULL,
  pedagogical_flags TEXT NOT NULL,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 19. Map Points
CREATE TABLE IF NOT EXISTS map_points (
  id TEXT PRIMARY KEY,
  school_id TEXT REFERENCES schools(id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES activities(id) ON DELETE SET NULL,
  core_id TEXT REFERENCES cores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  layer_type TEXT NOT NULL CHECK(layer_type IN ('TREE', 'QUADRAT', 'SOIL', 'WATER', 'LIGHT')),
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  details TEXT NOT NULL,
  data_status TEXT NOT NULL CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST')) DEFAULT 'DEMO'
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id);
CREATE INDEX IF NOT EXISTS idx_students_group ON students(group_id);
CREATE INDEX IF NOT EXISTS idx_questions_student ON questions(student_id);
CREATE INDEX IF NOT EXISTS idx_observations_student ON observations(student_id);
CREATE INDEX IF NOT EXISTS idx_measurements_obs ON measurements(observation_id);
CREATE INDEX IF NOT EXISTS idx_rubric_student ON rubric_scores(student_id);
CREATE INDEX IF NOT EXISTS idx_reflections_student ON reflections(student_id);
CREATE INDEX IF NOT EXISTS idx_instructor_obs_student ON instructor_observations(student_id);

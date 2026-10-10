-- DOSTLUK ORMANLARI DİJİTAL BİLİM VE DOĞA ARAŞTIRMA PLATFORMU
-- PostgreSQL Veritabanı Şeması (Phase 2)

-- 1. ENUM TİPLERİ
CREATE TYPE data_status_enum AS ENUM ('REAL', 'DEMO', 'SYNTHETIC', 'TEST');
CREATE TYPE user_role_enum AS ENUM ('ADMIN', 'TEACHER', 'STUDENT', 'SCHOOL_ADMIN', 'DEMO_VIEWER');
CREATE TYPE grade_level_enum AS ENUM ('5-6', '7-8');
CREATE TYPE completion_status_enum AS ENUM (
  'IN_PROGRESS', 'COMPLETED', 'COMPLETED_WITHOUT_NEW_QUESTION', 'TEACHER_REVIEW_REQUIRED'
);
CREATE TYPE cycle_stage_enum AS ENUM (
  'KESFET', 'SOR', 'TAHMIN_ET', 'OLC_DENE', 'KAYDET',
  'KARSILASTIR', 'YORUMLA', 'HARITALA', 'PAYLAS', 'YENI_SORU'
);
CREATE TYPE question_status_enum AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'NEEDS_REVISION', 'TRANSFERRED');
CREATE TYPE map_layer_enum AS ENUM ('TREE', 'QUADRAT', 'SOIL', 'WATER', 'LIGHT');

-- 2. TABLOLAR

-- Okullar
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  country VARCHAR(100) NOT NULL DEFAULT 'Türkiye',
  ecological_region VARCHAR(255) NOT NULL,
  latitude NUMERIC(9,6) NOT NULL,
  longitude NUMERIC(9,6) NOT NULL,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Kullanıcılar / Profiller
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  role user_role_enum NOT NULL DEFAULT 'STUDENT',
  school_id UUID REFERENCES schools(id) ON DELETE SET NULL,
  grade_level grade_level_enum,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Öğretmenler
CREATE TABLE teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  branch VARCHAR(100) NOT NULL,
  role VARCHAR(100) NOT NULL,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Proje Grupları
CREATE TABLE project_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  grade_level grade_level_enum NOT NULL,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Öğrenciler
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  group_id UUID REFERENCES project_groups(id) ON DELETE CASCADE,
  display_name VARCHAR(100) NOT NULL,
  grade_level grade_level_enum NOT NULL,
  demo_flag BOOLEAN DEFAULT TRUE,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5 Bilimsel Çekirdek
CREATE TABLE cores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  central_question TEXT NOT NULL,
  icon_name VARCHAR(50) NOT NULL
);

-- 9 Öğrenme Boyutu
CREATE TABLE learning_dimensions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL
);

-- Etkinlikler
CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  core_id UUID REFERENCES cores(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  objective TEXT NOT NULL,
  level grade_level_enum NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 45,
  location VARCHAR(150) NOT NULL,
  initial_curiosity TEXT NOT NULL,
  safety_notes TEXT NOT NULL,
  nature_ethics TEXT NOT NULL,
  backpack_items JSONB NOT NULL DEFAULT '[]',
  day_number INT NOT NULL DEFAULT 1,
  active BOOLEAN DEFAULT TRUE,
  completion_status completion_status_enum DEFAULT 'IN_PROGRESS',
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE activity_dimensions (
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  dimension_id UUID REFERENCES learning_dimensions(id) ON DELETE CASCADE,
  PRIMARY KEY (activity_id, dimension_id)
);

CREATE TABLE activity_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  cycle_stage cycle_stage_enum NOT NULL
);

-- Öğrenci Araştırma Soruları
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE SET NULL,
  core_id UUID REFERENCES cores(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  is_open BOOLEAN DEFAULT TRUE,
  is_researchable BOOLEAN DEFAULT TRUE,
  is_measurable BOOLEAN DEFAULT TRUE,
  teacher_score INT CHECK (teacher_score BETWEEN 1 AND 4),
  teacher_feedback TEXT,
  status question_status_enum NOT NULL DEFAULT 'PENDING',
  transferred_to_next_research BOOLEAN DEFAULT FALSE,
  day_number INT NOT NULL DEFAULT 1,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tahminler
CREATE TABLE predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
  prediction_text TEXT NOT NULL,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Saha Gözlemleri
CREATE TABLE observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  core_id UUID REFERENCES cores(id) ON DELETE CASCADE,
  observation_text TEXT NOT NULL,
  photo_url TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  observed_at TIMESTAMPTZ DEFAULT NOW(),
  data_status data_status_enum NOT NULL DEFAULT 'DEMO'
);

-- Ölçümler
CREATE TABLE measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id UUID REFERENCES observations(id) ON DELETE CASCADE,
  variable_name VARCHAR(150) NOT NULL,
  value NUMERIC(10,2) NOT NULL,
  unit VARCHAR(50) NOT NULL,
  method TEXT NOT NULL,
  measured_at TIMESTAMPTZ DEFAULT NOW(),
  data_status data_status_enum NOT NULL DEFAULT 'DEMO'
);

-- Deneyler
CREATE TABLE experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  group_id UUID REFERENCES project_groups(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  hypothesis TEXT NOT NULL,
  independent_variable VARCHAR(150) NOT NULL,
  dependent_variable VARCHAR(150) NOT NULL,
  control_variables TEXT NOT NULL,
  method TEXT NOT NULL,
  conclusion TEXT,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE experiment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_id UUID REFERENCES experiments(id) ON DELETE CASCADE,
  variable_name VARCHAR(150) NOT NULL,
  value NUMERIC(10,2) NOT NULL,
  unit VARCHAR(50) NOT NULL,
  condition VARCHAR(150) NOT NULL
);

-- Kanıtlar
CREATE TABLE evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  evidence_type VARCHAR(50) NOT NULL,
  file_url TEXT NOT NULL,
  auto_verified BOOLEAN DEFAULT FALSE,
  teacher_verified BOOLEAN DEFAULT FALSE,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rubrik Puanları
CREATE TABLE rubric_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  dimension_id UUID REFERENCES learning_dimensions(id) ON DELETE CASCADE,
  score INT CHECK (score BETWEEN 1 AND 4) NOT NULL,
  teacher_id UUID REFERENCES users(id) ON DELETE CASCADE,
  feedback TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Yansımalar
CREATE TABLE reflections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  learned TEXT NOT NULL,
  uncertain TEXT NOT NULL,
  new_question TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Harita Noktaları
CREATE TABLE map_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE SET NULL,
  core_id UUID REFERENCES cores(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  layer_type map_layer_enum NOT NULL,
  latitude NUMERIC(9,6) NOT NULL,
  longitude NUMERIC(9,6) NOT NULL,
  details JSONB NOT NULL DEFAULT '{}',
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Kardeş Okul Karşılaştırmaları
CREATE TABLE sister_school_comparisons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  target_school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  variable VARCHAR(150) NOT NULL,
  source_value VARCHAR(150) NOT NULL,
  target_value VARCHAR(150) NOT NULL,
  notes TEXT NOT NULL,
  data_status data_status_enum NOT NULL DEFAULT 'DEMO',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. İNDEKS KONTROLLERİ
CREATE INDEX idx_users_school ON users(school_id);
CREATE INDEX idx_students_group ON students(group_id);
CREATE INDEX idx_activities_core ON activities(core_id);
CREATE INDEX idx_questions_student ON questions(student_id);
CREATE INDEX idx_questions_transferred ON questions(transferred_to_next_research);
CREATE INDEX idx_measurements_obs ON measurements(observation_id);
CREATE INDEX idx_map_points_layer ON map_points(layer_type);

-- 4. UPDATED_AT TRIGGER
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_schools_updated_at BEFORE UPDATE ON schools FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

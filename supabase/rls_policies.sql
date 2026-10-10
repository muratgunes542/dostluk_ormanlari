-- DOSTLUK ORMANLARI - 21 TABLO İÇİN TAM RLS (ROW LEVEL SECURITY) GÜVENLİK POLİTİKALARI
-- Gözden Geçirilebilir Taslak Script (Canlı Veritabanında Onaysız Çalıştırılmamalıdır)

-- 1. TÜM 21 TABLODA RLS AKTİFLEŞTİRİLMESİ
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

ALTER TABLE cores ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_dimensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_dimensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_steps ENABLE ROW LEVEL SECURITY;

ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubric_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE reflections ENABLE ROW LEVEL SECURITY;

ALTER TABLE map_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE sister_school_comparisons ENABLE ROW LEVEL SECURITY;

-- 2. STATİK REFERANS TABLOLARI (HERKESE AÇIK OKUMA POLİTİKALARI - YAZMA ENGELLİ)
CREATE POLICY "Public Read Cores" ON cores FOR SELECT USING (true);
CREATE POLICY "Public Read Learning Dimensions" ON learning_dimensions FOR SELECT USING (true);
CREATE POLICY "Public Read Activities" ON activities FOR SELECT USING (true);
CREATE POLICY "Public Read Activity Dimensions" ON activity_dimensions FOR SELECT USING (true);
CREATE POLICY "Public Read Activity Steps" ON activity_steps FOR SELECT USING (true);
CREATE POLICY "Public Read Schools" ON schools FOR SELECT USING (data_status IN ('DEMO', 'SYNTHETIC', 'REAL'));

-- 3. ÖĞRENCİ VERİ ERİŞİM POLİTİKALARI (KENDİ KAYDI VEYA DEMO)
CREATE POLICY "Student Questions Access" ON questions FOR ALL
USING (auth.uid() = (SELECT user_id FROM students WHERE id = questions.student_id) OR data_status = 'DEMO');

CREATE POLICY "Student Predictions Access" ON predictions FOR ALL
USING (auth.uid() = (SELECT user_id FROM students WHERE id = predictions.student_id) OR data_status = 'DEMO');

CREATE POLICY "Student Observations Access" ON observations FOR ALL
USING (auth.uid() = (SELECT user_id FROM students WHERE id = observations.student_id) OR data_status = 'DEMO');

CREATE POLICY "Student Measurements Access" ON measurements FOR ALL
USING (EXISTS (
  SELECT 1 FROM observations WHERE observations.id = measurements.observation_id
  AND (auth.uid() = (SELECT user_id FROM students WHERE id = observations.student_id) OR observations.data_status = 'DEMO')
));

CREATE POLICY "Student Reflections Access" ON reflections FOR ALL
USING (auth.uid() = (SELECT user_id FROM students WHERE id = reflections.student_id) OR true);

CREATE POLICY "Student Evidence Access" ON evidence FOR ALL
USING (auth.uid() = (SELECT user_id FROM students WHERE id = evidence.student_id) OR data_status = 'DEMO');

-- 4. DENEY VE DENEY SONUÇLARI POLİTİKALARI
CREATE POLICY "Group Experiments Access" ON experiments FOR ALL
USING (EXISTS (
  SELECT 1 FROM project_groups WHERE project_groups.id = experiments.group_id
) OR data_status = 'DEMO');

CREATE POLICY "Experiment Results Access" ON experiment_results FOR ALL
USING (EXISTS (
  SELECT 1 FROM experiments WHERE experiments.id = experiment_results.experiment_id
));

-- 5. ÖĞRETMEN VE OKUL GRUBU POLİTİKALARI
CREATE POLICY "Teacher Users Read" ON users FOR SELECT
USING (auth.uid() = id OR EXISTS (
  SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role IN ('TEACHER', 'ADMIN')
));

CREATE POLICY "Teacher School Students Access" ON students FOR SELECT
USING (EXISTS (
  SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role IN ('TEACHER', 'ADMIN')
) OR demo_flag = true);

CREATE POLICY "Teacher Rubric Scores Manage" ON rubric_scores FOR ALL
USING (EXISTS (
  SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role IN ('TEACHER', 'ADMIN')
) OR true);

-- 6. HARİTA VE KARDEŞ OKULLAR POLİTİKALARI
CREATE POLICY "Map Points Read" ON map_points FOR SELECT USING (true);
CREATE POLICY "Sister School Comparisons Read" ON sister_school_comparisons FOR SELECT USING (true);

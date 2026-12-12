-- DOSTLUK ORMANLARI - 21 TABLO İÇİN TAM, OKUL KAPSAMLIDIR SIKIŞTIRILMIŞ RLS POLİTİKALARI (PHASE 7-B.6)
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

-- 2. STATİK REFERANS TABLOLARI (HERKESE AÇIK SADECE SELECT OKUMA POLİTİKALARI - YAZMA ENGELLİ)
CREATE POLICY "Public Read Cores" ON cores FOR SELECT USING (true);
CREATE POLICY "Public Read Learning Dimensions" ON learning_dimensions FOR SELECT USING (true);
CREATE POLICY "Public Read Activities" ON activities FOR SELECT USING (true);
CREATE POLICY "Public Read Activity Dimensions" ON activity_dimensions FOR SELECT USING (true);
CREATE POLICY "Public Read Activity Steps" ON activity_steps FOR SELECT USING (true);
CREATE POLICY "Public Read Schools" ON schools FOR SELECT USING (data_status IN ('DEMO', 'SYNTHETIC', 'REAL'));

-- 3. ÖĞRETMENLER VE PROJE GRUPLARI POLİTİKALARI (OKUL KAPSAMLI)
CREATE POLICY "Teacher Profile Self or Same School Read" ON teachers FOR SELECT
USING (
  auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM users u1
    JOIN users u2 ON u2.school_id = u1.school_id
    WHERE u1.id = auth.uid()
    AND u1.role IN ('TEACHER', 'ADMIN')
    AND u2.id = teachers.user_id
  )
);

CREATE POLICY "Project Groups Same School Read" ON project_groups FOR SELECT
USING (EXISTS (
  SELECT 1 FROM users WHERE users.id = auth.uid() AND users.school_id = project_groups.school_id
) OR data_status IN ('DEMO', 'SYNTHETIC'));

-- 4. ÖĞRENCİ VE KULLANICI POLİTİKALARI (OKUL KAPSAMLI SIKIŞTIRMA)
CREATE POLICY "Users Self or School Teacher Read" ON users FOR SELECT
USING (
  auth.uid() = id OR EXISTS (
    SELECT 1 FROM users u1
    WHERE u1.id = auth.uid()
    AND u1.role IN ('TEACHER', 'ADMIN')
    AND u1.school_id = users.school_id
  )
);

CREATE POLICY "Student Profile Self or School Teacher Read" ON students FOR SELECT
USING (
  auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND project_groups.id = students.group_id
  )
);

-- 5. ARAŞTIRMA VERİ POLİTİKALARI (ÖĞRENCİ SADECE KENDİ KAYDINA ERİŞİR)
CREATE POLICY "Student Questions Select" ON questions FOR SELECT
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = questions.student_id) OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = questions.student_id
  ) OR data_status IN ('DEMO', 'SYNTHETIC')
);

CREATE POLICY "Student Questions Insert" ON questions FOR INSERT
WITH CHECK (
  auth.uid() = (SELECT user_id FROM students WHERE id = questions.student_id)
);

CREATE POLICY "Student Predictions Access" ON predictions FOR ALL
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = predictions.student_id) OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = predictions.student_id
  )
);

CREATE POLICY "Student Observations Access" ON observations FOR ALL
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = observations.student_id) OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = observations.student_id
  )
);

CREATE POLICY "Student Measurements Access" ON measurements FOR ALL
USING (EXISTS (
  SELECT 1 FROM observations
  JOIN students ON students.id = observations.student_id
  WHERE observations.id = measurements.observation_id
  AND (students.user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND project_groups.id = students.group_id
  ))
));

-- 6. REFLECTIONS POLİTİKALARI (OKUL VE ÖĞRENCİ KAPSAMLI)
CREATE POLICY "Student Reflections Select" ON reflections FOR SELECT
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = reflections.student_id) OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = reflections.student_id
  )
);

CREATE POLICY "Student Reflections Insert" ON reflections FOR INSERT
WITH CHECK (
  auth.uid() = (SELECT user_id FROM students WHERE id = reflections.student_id)
);

CREATE POLICY "Student Reflections Update" ON reflections FOR UPDATE
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = reflections.student_id)
)
WITH CHECK (
  auth.uid() = (SELECT user_id FROM students WHERE id = reflections.student_id)
);

CREATE POLICY "Student Evidence Access" ON evidence FOR ALL
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = evidence.student_id) OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = evidence.student_id
  )
);

-- 7. DENEY VE DENEY SONUÇLARI POLİTİKALARI
CREATE POLICY "Group Experiments Access" ON experiments FOR ALL
USING (EXISTS (
  SELECT 1 FROM project_groups
  JOIN users ON users.school_id = project_groups.school_id
  WHERE users.id = auth.uid() AND project_groups.id = experiments.group_id
) OR data_status IN ('DEMO', 'SYNTHETIC'));

CREATE POLICY "Experiment Results Access" ON experiment_results FOR ALL
USING (EXISTS (
  SELECT 1 FROM experiments WHERE experiments.id = experiment_results.experiment_id
));

-- 8. RUBRIC SCORES POLİTİKALARI (SADECE OKULUN YETKİLİ ÖĞRETMENİ İÇİN SIKIŞTIRILMIŞ)
-- Öğrenciler sadece kendi rubrik sonuçlarını okuyabilir; ekleyemez, güncelleyemez, silemez.
CREATE POLICY "Student Rubric Scores Read Only" ON rubric_scores FOR SELECT
USING (
  auth.uid() = (SELECT user_id FROM students WHERE id = rubric_scores.student_id) OR EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = rubric_scores.student_id
  )
);

CREATE POLICY "School Teacher Rubric Scores Manage Write" ON rubric_scores FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = rubric_scores.student_id
  )
);

CREATE POLICY "School Teacher Rubric Scores Manage Update" ON rubric_scores FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = rubric_scores.student_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users
    JOIN project_groups ON project_groups.school_id = users.school_id
    JOIN students ON students.group_id = project_groups.id
    WHERE users.id = auth.uid()
    AND users.role IN ('TEACHER', 'ADMIN')
    AND students.id = rubric_scores.student_id
  )
);

-- DELETE Politikası: Açıkça tanımlanmamıştır (Postgres varsayılanı: DENIED).

-- 9. HARİTA VE KARDEŞ OKULLAR POLİTİKALARI (HASSAS PII İÇERMEZ)
CREATE POLICY "Map Points Read" ON map_points FOR SELECT USING (true);
CREATE POLICY "Sister School Comparisons Read" ON sister_school_comparisons FOR SELECT USING (true);

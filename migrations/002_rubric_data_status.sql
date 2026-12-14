-- Preserve existing rubric records while making their research/demo status explicit.
ALTER TABLE rubric_scores
  ADD COLUMN data_status TEXT NOT NULL DEFAULT 'DEMO'
  CHECK(data_status IN ('REAL', 'DEMO', 'SYNTHETIC', 'TEST'));

UPDATE rubric_scores
SET data_status = COALESCE(
  (SELECT students.data_status FROM students WHERE students.id = rubric_scores.student_id),
  'DEMO'
);

CREATE INDEX IF NOT EXISTS idx_rubric_data_status ON rubric_scores(data_status);

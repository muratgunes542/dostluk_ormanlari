-- Migration 006: Append-Only Rubrics with evaluated_at, source, idempotency_key, and database triggers

ALTER TABLE rubric_scores ADD COLUMN source TEXT NOT NULL DEFAULT 'LEGACY';
ALTER TABLE rubric_scores ADD COLUMN evaluated_at DATETIME NOT NULL DEFAULT '1970-01-01 00:00:00';
ALTER TABLE rubric_scores ADD COLUMN idempotency_key TEXT;

UPDATE rubric_scores
SET evaluated_at = COALESCE(created_at, CURRENT_TIMESTAMP),
    source = 'LEGACY'
WHERE evaluated_at = '1970-01-01 00:00:00' OR source IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_rubric_idempotency
ON rubric_scores(idempotency_key)
WHERE idempotency_key IS NOT NULL;

-- Append-Only Triggers: Prevent UPDATE and DELETE on rubric_scores
CREATE TRIGGER IF NOT EXISTS trg_rubric_prevent_update
BEFORE UPDATE ON rubric_scores
BEGIN
    SELECT RAISE(ABORT, 'Append-Only Error: Rubric evaluations cannot be updated.');
END;

CREATE TRIGGER IF NOT EXISTS trg_rubric_prevent_delete
BEFORE DELETE ON rubric_scores
BEGIN
    SELECT RAISE(ABORT, 'Append-Only Error: Rubric evaluations cannot be deleted.');
END;

-- Referential Integrity Triggers: Prevent deleting parent records with associated rubric scores
CREATE TRIGGER IF NOT EXISTS trg_student_prevent_delete_with_rubrics
BEFORE DELETE ON students
BEGIN
    SELECT RAISE(ABORT, 'Integrity Error: Cannot delete student with historical rubric evaluations.');
END;

CREATE TRIGGER IF NOT EXISTS trg_activity_prevent_delete_with_rubrics
BEFORE DELETE ON activities
BEGIN
    SELECT RAISE(ABORT, 'Integrity Error: Cannot delete activity with historical rubric evaluations.');
END;

CREATE TRIGGER IF NOT EXISTS trg_dimension_prevent_delete_with_rubrics
BEFORE DELETE ON learning_dimensions
BEGIN
    SELECT RAISE(ABORT, 'Integrity Error: Cannot delete learning dimension with historical rubric evaluations.');
END;

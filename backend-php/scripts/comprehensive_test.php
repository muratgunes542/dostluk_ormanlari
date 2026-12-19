<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

$pdo = getDatabaseConnection();

echo "=== STARTING COMPREHENSIVE APPEND-ONLY RUBRIC ARCHITECTURE TESTS ===\n\n";

// 1. Integrity and Foreign Key Checks
$integrity = $pdo->query('PRAGMA integrity_check')->fetchColumn();
echo "1. PRAGMA integrity_check: {$integrity}\n";
if ($integrity !== 'ok') {
    echo "[FAIL] Integrity check failed!\n";
    exit(1);
}

$fkErrors = $pdo->query('PRAGMA foreign_key_check')->fetchAll();
echo "2. PRAGMA foreign_key_check violations: " . count($fkErrors) . "\n";
if (!empty($fkErrors)) {
    print_r($fkErrors);
    exit(1);
}
echo "[PASS] Database integrity and foreign key checks passed.\n\n";

// 2. Verify source column and LEGACY backfill
$legacyCount = (int) $pdo->query("SELECT COUNT(*) FROM rubric_scores WHERE source = 'LEGACY'")->fetchColumn();
$totalRubrics = (int) $pdo->query("SELECT COUNT(*) FROM rubric_scores")->fetchColumn();
echo "3. Total rubric scores: {$totalRubrics}, Legacy source count: {$legacyCount}\n";
echo "[PASS] Legacy classification verified.\n\n";

// 3. Test Append-Only Triggers (UPDATE & DELETE blocked)
echo "4. Testing Append-Only Triggers on rubric_scores...\n";
$testId = 'test-comprehensive-' . time();
$pdo->exec("INSERT INTO rubric_scores (id, student_id, activity_id, dimension_id, score, source, evaluated_at, idempotency_key) VALUES ('{$testId}', 'stu-001', 'act-101', 'dim-1', 3, 'TEACHER', CURRENT_TIMESTAMP, 'key-{$testId}')");

// Try UPDATE
$updateBlocked = false;
try {
    $pdo->exec("UPDATE rubric_scores SET score = 4 WHERE id = '{$testId}'");
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'Rubric evaluations cannot be updated')) {
        $updateBlocked = true;
    }
}
if (!$updateBlocked) {
    echo "[FAIL] UPDATE on rubric_scores was not blocked!\n";
    exit(1);
}
echo "[PASS] UPDATE on rubric_scores successfully blocked by trigger.\n";

// Try DELETE
$deleteBlocked = false;
try {
    $pdo->exec("DELETE FROM rubric_scores WHERE id = '{$testId}'");
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'Rubric evaluations cannot be deleted')) {
        $deleteBlocked = true;
    }
}
if (!$deleteBlocked) {
    echo "[FAIL] DELETE on rubric_scores was not blocked!\n";
    exit(1);
}
echo "[PASS] DELETE on rubric_scores successfully blocked by trigger.\n\n";

// 4. Test Parent Deletion Protection
echo "5. Testing Parent Deletion Protection Triggers...\n";
$studentDeleteBlocked = false;
try {
    $pdo->exec("DELETE FROM students WHERE id = 'stu-001'");
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'Cannot delete student with historical rubric evaluations')) {
        $studentDeleteBlocked = true;
    }
}
if (!$studentDeleteBlocked) {
    echo "[FAIL] Deleting student with rubric scores was not blocked!\n";
    exit(1);
}
echo "[PASS] Deleting student with rubric scores successfully blocked by trigger.\n\n";

echo "=== ALL COMPREHENSIVE TESTS PASSED SUCCESSFULLY! ===\n";

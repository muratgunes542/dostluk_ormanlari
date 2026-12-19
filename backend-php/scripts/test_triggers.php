<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

$pdo = getDatabaseConnection();

echo "Testing Database Triggers...\n";

// 1. Test Insert
try {
    $stmt = $pdo->prepare("INSERT INTO rubric_scores (id, student_id, activity_id, dimension_id, score, source, evaluated_at, idempotency_key) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)");
    $stmt->execute(['test-rub-trigger', 'stu-001', 'act-101', 'dim-1', 3, 'TEACHER', 'test-idemp-key-1']);
    echo "[PASS] Insert rubric score succeeded.\n";
} catch (Throwable $e) {
    echo "[FAIL] Insert rubric score failed: " . $e->getMessage() . "\n";
    exit(1);
}

// 2. Test Update (should fail)
try {
    $stmt = $pdo->prepare("UPDATE rubric_scores SET score = 4 WHERE id = 'test-rub-trigger'");
    $stmt->execute();
    echo "[FAIL] Update rubric score succeeded unexpectedly (should be blocked by trigger).\n";
    exit(1);
} catch (Throwable $e) {
    echo "[PASS] Update rubric score blocked: " . $e->getMessage() . "\n";
}

// 3. Test Delete rubric (should fail)
try {
    $stmt = $pdo->prepare("DELETE FROM rubric_scores WHERE id = 'test-rub-trigger'");
    $stmt->execute();
    echo "[FAIL] Delete rubric score succeeded unexpectedly (should be blocked by trigger).\n";
    exit(1);
} catch (Throwable $e) {
    echo "[PASS] Delete rubric score blocked: " . $e->getMessage() . "\n";
}

// 4. Test Delete student with rubric (should fail)
try {
    $stmt = $pdo->prepare("DELETE FROM students WHERE id = 'stu-001'");
    $stmt->execute();
    echo "[FAIL] Delete student with rubric succeeded unexpectedly (should be blocked by trigger).\n";
    exit(1);
} catch (Throwable $e) {
    echo "[PASS] Delete student with rubric blocked: " . $e->getMessage() . "\n";
}

echo "All Trigger Tests Passed Successfully!\n";

<?php
declare(strict_types=1);

$src = __DIR__ . '/../storage/dostluk_local.sqlite';
$tempDb = __DIR__ . '/../storage/test_audit.sqlite';
copy($src, $tempDb);

$pdo = new PDO('sqlite:' . $tempDb);
$pdo->exec('PRAGMA foreign_keys = ON');

echo "=== SECURE TEST ENVIRONMENT AUDIT ===\n";

// 1. Test UPDATE block on rubric_scores
$updateBlocked = false;
try {
    $pdo->exec("UPDATE rubric_scores SET score = 1 WHERE source = 'LEGACY'");
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'Rubric evaluations cannot be updated')) {
        $updateBlocked = true;
    }
}
echo "1. UPDATE block trigger test: " . ($updateBlocked ? "BAŞARILI" : "BAŞARISIZ") . "\n";

// 2. Test DELETE block on rubric_scores
$deleteBlocked = false;
try {
    $pdo->exec("DELETE FROM rubric_scores WHERE source = 'LEGACY'");
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'Rubric evaluations cannot be deleted')) {
        $deleteBlocked = true;
    }
}
echo "2. DELETE block trigger test: " . ($deleteBlocked ? "BAŞARILI" : "BAŞARISIZ") . "\n";

// 3. Test Student delete block
$studentDeleteBlocked = false;
try {
    $pdo->exec("DELETE FROM students WHERE id = 'stu-001'");
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'Cannot delete student with historical')) {
        $studentDeleteBlocked = true;
    }
}
echo "3. Student delete protection trigger test: " . ($studentDeleteBlocked ? "BAŞARILI" : "BAŞARISIZ") . "\n";

// Cleanup temp db
@unlink($tempDb);
echo "=== SECURE TEST ENVIRONMENT COMPLETED ===\n";

<?php
declare(strict_types=1);

$dbPath = __DIR__ . '/../storage/dostluk_local.sqlite';
if (!file_exists($dbPath)) {
    echo "ERROR: Database not found at {$dbPath}\n";
    exit(1);
}

$pdo = new PDO('sqlite:' . $dbPath, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

echo "=== 1. INTEGRITY CHECK ===\n";
$integrity = $pdo->query('PRAGMA integrity_check')->fetchColumn();
echo "integrity_check: {$integrity}\n\n";

echo "=== 2. FOREIGN KEY CHECK ===\n";
$fkErrors = $pdo->query('PRAGMA foreign_key_check')->fetchAll();
echo "foreign_key_check violations: " . count($fkErrors) . "\n";
print_r($fkErrors);
echo "\n";

echo "=== 3. RUBRIC SCORES COUNT & SOURCE DISTRIBUTION ===\n";
$totalRubrics = (int) $pdo->query('SELECT COUNT(*) FROM rubric_scores')->fetchColumn();
echo "Total rubric_scores: {$totalRubrics}\n";
$sourceDist = $pdo->query('SELECT source, COUNT(*) as cnt FROM rubric_scores GROUP BY source')->fetchAll();
print_r($sourceDist);
echo "\n";

echo "=== 4. EVALUATED_AT & CREATED_AT CONSISTENCY ===\n";
$mismatchCount = (int) $pdo->query("SELECT COUNT(*) FROM rubric_scores WHERE source = 'LEGACY' AND evaluated_at != created_at")->fetchColumn();
echo "Legacy rows where evaluated_at != created_at: {$mismatchCount}\n\n";

echo "=== 5. IDEMPOTENCY INDEX STATUS ===\n";
$indexes = $pdo->query("PRAGMA index_list(rubric_scores)")->fetchAll();
print_r($indexes);
$idxInfo = $pdo->query("PRAGMA index_info(idx_rubric_idempotency)")->fetchAll();
print_r($idxInfo);
echo "\n";

echo "=== 6. TRIGGER LIST ===\n";
$triggers = $pdo->query("SELECT name, tbl_name, sql FROM sqlite_master WHERE type='trigger'")->fetchAll();
print_r($triggers);
echo "\n";

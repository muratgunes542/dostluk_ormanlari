<?php
declare(strict_types=1);

$pdo = new PDO('sqlite::memory:');
$pdo->exec('CREATE TABLE test(id INT);');
try {
    $pdo->exec('ALTER TABLE test ADD COLUMN IF NOT EXISTS col1 TEXT;');
    echo "IF NOT EXISTS is supported!\n";
} catch (Exception $e) {
    echo "IF NOT EXISTS NOT supported: " . $e->getMessage() . "\n";
}

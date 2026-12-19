<?php
declare(strict_types=1);

$dbs = ['local.db', 'backend-php/storage/dostluk_local.sqlite'];
foreach ($dbs as $dbPath) {
    echo "=== DB: {$dbPath} ===\n";
    $pdo = new PDO('sqlite:' . $dbPath);
    $tables = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($tables as $t) {
        $cnt = $pdo->query("SELECT COUNT(*) FROM \"{$t}\"")->fetchColumn();
        echo "  - {$t}: {$cnt} rows\n";
    }
}

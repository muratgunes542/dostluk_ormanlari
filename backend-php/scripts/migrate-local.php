<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$migrationsDir = $root . DIRECTORY_SEPARATOR . 'migrations';
$storageDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'storage';

$dbFile = $root . DIRECTORY_SEPARATOR . 'backend-php' . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'dostluk_local.sqlite';

if (!is_dir($migrationsDir)) {
    throw new RuntimeException('Migration directory not found.');
}

$files = glob($migrationsDir . DIRECTORY_SEPARATOR . '*.sql');
sort($files, SORT_STRING);

if (!$files) {
    throw new RuntimeException('No SQL migration files found.');
}

$pdo = new PDO('sqlite:' . $dbFile, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

$pdo->exec('PRAGMA foreign_keys = ON');

$pdo->exec("
    CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
");

echo "Database: {$dbFile}\n";
echo "SQLite: " . $pdo->query('SELECT sqlite_version()')->fetchColumn() . "\n\n";

foreach ($files as $file) {
    $filename = basename($file);
    $versionName = pathinfo($filename, PATHINFO_FILENAME);

    $check = $pdo->prepare(
        'SELECT COUNT(*) FROM schema_migrations WHERE version = ? OR version = ?'
    );
    $check->execute([$filename, $versionName]);

    if ((int) $check->fetchColumn() > 0) {
        echo "[SKIP] {$filename}\n";
        continue;
    }

    $sql = file_get_contents($file);

    if ($sql === false || trim($sql) === '') {
        throw new RuntimeException("Empty or unreadable migration: {$filename}");
    }

    echo "[RUN ] {$filename}\n";

    try {
        $pdo->beginTransaction();
        $pdo->exec($sql);

        $insert = $pdo->prepare(
            'INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)'
        );
        $insert->execute([$versionName]);

        $pdo->commit();

        echo "[ OK ] {$filename}\n";
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        echo "[FAIL] {$filename}: {$e->getMessage()}\n";
        exit(1);
    }
}

echo "\n===== TABLES =====\n";

$tables = $pdo->query("
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    ORDER BY name
")->fetchAll(PDO::FETCH_COLUMN);

foreach ($tables as $table) {
    echo "- {$table}\n";
}

echo "\n===== FOREIGN KEY CHECK =====\n";

$fkErrors = $pdo->query('PRAGMA foreign_key_check')->fetchAll();

if ($fkErrors) {
    print_r($fkErrors);
    exit(1);
}

echo "OK: No foreign key violations.\n";

echo "\n===== INTEGRITY CHECK =====\n";

$integrity = $pdo->query('PRAGMA integrity_check')->fetchColumn();
echo $integrity . "\n";

if ($integrity !== 'ok') {
    exit(1);
}

echo "\n===== MIGRATION STATUS =====\n";

echo $pdo->query(
    'SELECT COUNT(*) FROM schema_migrations'
)->fetchColumn() . " migrations applied.\n";

echo "\nLOCAL DATABASE MIGRATION COMPLETED.\n";

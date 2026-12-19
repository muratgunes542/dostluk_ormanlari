<?php
declare(strict_types=1);

function getDatabaseConnection(): PDO
{
    static $connection = null;

    if ($connection instanceof PDO) {
        return $connection;
    }

    $projectRoot = dirname(__DIR__, 2);
    $dbFile = $projectRoot . DIRECTORY_SEPARATOR . 'backend-php' . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'dostluk_local.sqlite';

    if (!is_file($dbFile)) {
        throw new RuntimeException('SQLite database file not found: ' . $dbFile);
    }

    $connection = new PDO('sqlite:' . $dbFile, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $connection->exec('PRAGMA foreign_keys = ON');
    $connection->exec('PRAGMA busy_timeout = 5000');
    $connection->exec('PRAGMA journal_mode = WAL');

    return $connection;
}
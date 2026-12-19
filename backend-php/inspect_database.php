<?php
declare(strict_types=1);

try {
    $db = new PDO(
        'sqlite:' . __DIR__ . '/storage/dostluk_local.sqlite'
    );

    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    echo "\n===== USERS TABLOSU =====\n";

    foreach ($db->query('PRAGMA table_info(users)') as $row) {
        echo $row['name'] . ' | '
            . $row['type'] . ' | NOT NULL: '
            . $row['notnull'] . PHP_EOL;
    }

    echo "\n===== ILGILI TABLOLAR =====\n";

    $tables = [
        'users',
        'students',
        'student_participant_map'
    ];

    foreach ($tables as $table) {
        $stmt = $db->prepare(
            'SELECT name FROM sqlite_master WHERE type = ? AND name = ?'
        );

        $stmt->execute(['table', $table]);

        echo $table . ': '
            . ($stmt->fetchColumn() ? 'MEVCUT' : 'YOK')
            . PHP_EOL;
    }

    echo "\n===== USERS KAYIT SAYISI =====\n";

    echo $db->query(
        'SELECT COUNT(*) FROM users'
    )->fetchColumn() . PHP_EOL;

} catch (Throwable $e) {
    echo 'HATA: ' . $e->getMessage() . PHP_EOL;
    exit(1);
}
<?php
require __DIR__ . '/bootstrap.php';

$db = getDatabaseConnection();

foreach (['users', 'sessions', 'students', 'student_participant_map'] as $table) {
    echo "\n===== {$table} =====\n";

    try {
        $stmt = $db->query("PRAGMA table_info(\"{$table}\")");

        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $column) {
            echo $column['name'] . ' | ' . $column['type'] . ' | NOT NULL: ' . $column['notnull'] . "\n";
        }
    } catch (Throwable $e) {
        echo "HATA: " . $e->getMessage() . "\n";
    }
}

<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

try {
    require_once dirname(__DIR__) . '/backend-php/config/database.php';

    $db = getDatabaseConnection();
    $result = $db->query(
        'SELECT VERSION() AS version, DATABASE() AS database_name, @@port AS port'
    )->fetch();

    echo json_encode([
        'success' => true,
        'message' => 'PHP ve MariaDB/MySQL bağlantısı başarılı.',
        'database' => $result,
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
} catch (Throwable $e) {
    error_log('[DOSTLUK_DB_TEST] ' . $e->getMessage());
    http_response_code(500);

    echo json_encode([
        'success' => false,
        'message' => 'Veritabanı bağlantısı kurulamadı. Sunucu günlüklerini kontrol edin.',
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
}

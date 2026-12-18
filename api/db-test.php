<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

try {
    require_once dirname(__DIR__) . '/vendor/autoload.php';
    require_once dirname(__DIR__) . '/backend-php/config/database.php';

    $db = getDatabaseConnection();
    $rows = $db->query('SELECT sqlite_version() AS sqlite_version')->fetchArray(
        \Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC
    );

    echo json_encode([
        'success' => true,
        'message' => 'PHP ile mevcut Turso/libSQL veritabanına bağlantı başarılı.',
        'backend' => 'PHP',
        'database' => 'Turso/libSQL',
        'sqlite_version' => $rows[0]['sqlite_version'] ?? null,
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
} catch (Throwable $e) {
    error_log('[DOSTLUK_TURSO_TEST] ' . $e->getMessage());
    http_response_code(500);

    echo json_encode([
        'success' => false,
        'message' => 'Turso bağlantısı kurulamadı. Sunucu yapılandırmasını ve günlükleri kontrol edin.',
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
}

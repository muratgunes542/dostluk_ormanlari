<?php
declare(strict_types=1);

if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, [
        'success' => false,
        'error' => 'Method not allowed',
    ]);
}

try {
    $db = getDatabaseConnection();

    $result = $db->query('SELECT 1 AS connection_test')->fetch();

    if ((int) ($result['connection_test'] ?? 0) !== 1) {
        throw new RuntimeException('SQLite health check failed.');
    }

    $version = $db->query('SELECT sqlite_version() AS version')->fetch();

    $tables = $db->query(
        "SELECT COUNT(*) AS total
         FROM sqlite_master
         WHERE type = 'table'
         AND name NOT LIKE 'sqlite_%'"
    )->fetch();

    jsonResponse(200, [
        'success' => true,
        'status' => 'healthy',
        'message' => 'Dostluk Ormanlari PHP API calisiyor.',
        'database' => 'connected',
        'database_driver' => 'sqlite',
        'sqlite_version' => $version['version'] ?? null,
        'table_count' => (int) ($tables['total'] ?? 0),
        'timestamp' => gmdate(DATE_ATOM),
    ]);

} catch (Throwable $e) {
    error_log('[PHP_API_HEALTH] ' . $e->getMessage());

    jsonResponse(503, [
        'success' => false,
        'status' => 'unhealthy',
        'database' => 'disconnected',
        'error' => 'Database connection failed.',
    ]);
}
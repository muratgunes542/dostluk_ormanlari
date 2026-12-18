<?php
declare(strict_types=1);

if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    $db = getDatabaseConnection();
    $db->query('SELECT 1')->fetchArray(\Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC);

    $foreignKeyRows = $db->query('PRAGMA foreign_keys')->fetchArray(
        \Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC
    );
    $foreignKeysActive = (int) ($foreignKeyRows[0]['foreign_keys'] ?? 0) === 1;

    $tableRows = $db->query(
        "SELECT name FROM sqlite_master
         WHERE type = 'table'
           AND name IN ('users', 'schools', 'schema_migrations')"
    )->fetchArray(\Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC);

    $tables = array_column($tableRows, 'name');
    $hasRequiredTables = in_array('users', $tables, true)
        && in_array('schools', $tables, true);

    $migrationVersion = 'unknown';
    if (in_array('schema_migrations', $tables, true)) {
        $migrationRows = $db->query(
            'SELECT version FROM schema_migrations ORDER BY applied_at DESC LIMIT 1'
        )->fetchArray(\Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC);
        $migrationVersion = (string) ($migrationRows[0]['version'] ?? 'unknown');
    }

    if (!$hasRequiredTables) {
        jsonResponse(503, [
            'status' => 'degraded',
            'database' => 'connected',
            'schema' => 'incomplete',
            'timestamp' => gmdate(DATE_ATOM),
        ]);
    }

    $databaseUrl = (string) getenv('TURSO_DATABASE_URL');
    $databaseHost = parse_url(
        str_starts_with($databaseUrl, 'libsql://')
            ? 'https://' . substr($databaseUrl, 9)
            : $databaseUrl,
        PHP_URL_HOST
    );

    jsonResponse(200, [
        'status' => 'healthy',
        'database' => 'connected',
        'databaseLabel' => $databaseHost ?: 'Turso/libSQL',
        'foreignKeys' => $foreignKeysActive ? 'active' : 'inactive',
        'migrationVersion' => $migrationVersion,
        'timestamp' => gmdate(DATE_ATOM),
    ]);
} catch (Throwable $e) {
    error_log('[DOSTLUK_HEALTH] ' . $e->getMessage());
    jsonResponse(500, [
        'status' => 'unhealthy',
        'error' => 'Database connection or health check failed',
        'timestamp' => gmdate(DATE_ATOM),
    ]);
}

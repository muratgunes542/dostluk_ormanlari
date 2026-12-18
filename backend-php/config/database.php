<?php
declare(strict_types=1);

use Darkterminal\TursoHttp\LibSQL;

/**
 * Shared Turso/libSQL HTTP client.
 * Connects to the existing database; it never creates or replaces one.
 */
function getDatabaseConnection(): LibSQL
{
    static $connection = null;

    if ($connection instanceof LibSQL) {
        return $connection;
    }

    $databaseUrl = trim((string) (
        getenv('TURSO_DATABASE_URL')
        ?: ($_ENV['TURSO_DATABASE_URL'] ?? $_SERVER['TURSO_DATABASE_URL'] ?? '')
    ));
    $authToken = trim((string) (
        getenv('TURSO_AUTH_TOKEN')
        ?: ($_ENV['TURSO_AUTH_TOKEN'] ?? $_SERVER['TURSO_AUTH_TOKEN'] ?? '')
    ));

    if ($databaseUrl === '' || $authToken === '') {
        throw new RuntimeException('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must both be configured.');
    }

    if (!extension_loaded('curl')) {
        throw new RuntimeException('The PHP cURL extension is required for the Turso HTTP connection.');
    }

    if (!str_starts_with($databaseUrl, 'libsql://') && !str_starts_with($databaseUrl, 'https://')) {
        throw new RuntimeException('TURSO_DATABASE_URL must be a libsql:// or https:// URL.');
    }

    $connection = new LibSQL('dbname=' . $databaseUrl . '&authToken=' . $authToken);
    return $connection;
}

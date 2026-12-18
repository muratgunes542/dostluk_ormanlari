<?php
declare(strict_types=1);

use Darkterminal\TursoHttp\LibSQL;

/**
 * Shared Turso/libSQL HTTP client.
 *
 * This intentionally connects to the existing Turso database. It does not
 * create, migrate, or replace the database and never falls back to a local DB.
 */
function getDatabaseConnection(): LibSQL
{
    static $connection = null;

    if ($connection instanceof LibSQL) {
        return $connection;
    }

    $databaseUrl = trim((string) (getenv('TURSO_DATABASE_URL') ?: ''));
    $authToken = trim((string) (getenv('TURSO_AUTH_TOKEN') ?: ''));

    if ($databaseUrl === '' || $authToken === '') {
        throw new RuntimeException(
            'TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must both be configured.'
        );
    }

    if (!extension_loaded('curl')) {
        throw new RuntimeException('The PHP cURL extension is required for the Turso HTTP connection.');
    }

    if (!str_starts_with($databaseUrl, 'libsql://') && !str_starts_with($databaseUrl, 'https://')) {
        throw new RuntimeException('TURSO_DATABASE_URL must be a libsql:// or https:// URL.');
    }

    $dsn = 'dbname=' . $databaseUrl . '&authToken=' . $authToken;
    $connection = new LibSQL($dsn);

    return $connection;
}

<?php
declare(strict_types=1);

/**
 * PDO connection for the PHP backend.
 *
 * Local WampServer defaults are intentionally limited to development.
 * Production (including Vercel) must provide DB_HOST, DB_PORT, DB_NAME,
 * DB_USER and DB_PASSWORD as environment variables.
 */
function getDatabaseConnection(): PDO
{
    $isProduction = getenv('VERCEL') === '1'
        || getenv('APP_ENV') === 'production'
        || getenv('NODE_ENV') === 'production';

    $host = getenv('DB_HOST') ?: ($isProduction ? '' : '127.0.0.1');
    $port = getenv('DB_PORT') ?: '3307';
    $name = getenv('DB_NAME') ?: 'dostluk_ormanlari';
    $user = getenv('DB_USER') ?: ($isProduction ? '' : 'root');
    $pass = getenv('DB_PASSWORD') ?: '';

    if ($host === '' || $user === '' || ($isProduction && getenv('DB_PASSWORD') === false)) {
        throw new RuntimeException('Production database environment variables are incomplete.');
    }

    if (!in_array('mysql', PDO::getAvailableDrivers(), true)) {
        throw new RuntimeException('PDO MySQL driver is not available in this PHP runtime.');
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $host,
        $port,
        $name
    );

    return new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 8,
    ]);
}

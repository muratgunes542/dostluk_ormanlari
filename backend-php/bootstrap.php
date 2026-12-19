<?php
declare(strict_types=1);

$projectRoot = dirname(__DIR__);

// Yerel ortam değişkenlerini yükle.
$envFile = $projectRoot . '/.env.local';

if (is_file($envFile)) {
    foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $line = trim($line);

        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }

        if (!preg_match('/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/', $line, $matches)) {
            continue;
        }

        $key = $matches[1];

        if (getenv($key) !== false) {
            continue;
        }

        $value = trim($matches[2]);

        if (strlen($value) >= 2) {
            $first = $value[0];
            $last = substr($value, -1);

            if (($first === '"' && $last === '"') ||
                ($first === "'" && $last === "'")) {
                $value = substr($value, 1, -1);
            }
        }

        putenv("$key=$value");
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }
}

// Composer varsa yükle; yeni backend temel olarak PDO kullanır.
$autoload = $projectRoot . '/vendor/autoload.php';

if (is_file($autoload)) {
    require_once $autoload;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/lib/http.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/authorization.php';

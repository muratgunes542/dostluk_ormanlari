<?php
declare(strict_types=1);

$projectRoot = dirname(__DIR__);

if (is_file($projectRoot . '/.env') && class_exists(\Dotenv\Dotenv::class)) {
    \Dotenv\Dotenv::createImmutable($projectRoot)->safeLoad();
}

require_once $projectRoot . '/vendor/autoload.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/lib/http.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/authorization.php';

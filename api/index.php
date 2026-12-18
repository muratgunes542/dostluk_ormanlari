<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/backend-php/bootstrap.php';

/**
 * Single PHP entry point for all /api/* requests.
 * Existing React /api/... URLs remain unchanged.
 */
$uri = (string) ($_SERVER['REQUEST_URI'] ?? '/api');
$path = (string) (parse_url($uri, PHP_URL_PATH) ?: '/');
$path = preg_replace('#^/api/?#', '/', $path) ?? '/';
$path = rtrim($path, '/') ?: '/';

$routes = [
    '/health' => dirname(__DIR__) . '/backend-php/routes/system/health.php',
    '/db-test' => __DIR__ . '/db-test.php',
    '/demo-status' => dirname(__DIR__) . '/backend-php/routes/system/demo-status.php',

    '/auth/login' => dirname(__DIR__) . '/backend-php/routes/auth/login.php',
    '/auth/logout' => dirname(__DIR__) . '/backend-php/routes/auth/logout.php',
    '/auth/me' => dirname(__DIR__) . '/backend-php/routes/auth/session.php',
    '/auth/session' => dirname(__DIR__) . '/backend-php/routes/auth/session.php',

    '/activities/catalog' => dirname(__DIR__) . '/backend-php/routes/activities/catalog.php',
    '/teacher/groups' => dirname(__DIR__) . '/backend-php/routes/teacher/groups.php',
    '/teacher/students' => dirname(__DIR__) . '/backend-php/routes/teacher/students.php',
];

if (isset($routes[$path])) {
    require $routes[$path];
    exit;
}

jsonResponse(501, [
    'success' => false,
    'error' => 'Bu API uç noktası PHP aktarım planında henüz etkinleştirilmedi.',
    'path' => $path,
]);

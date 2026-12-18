<?php
declare(strict_types=1);

/**
 * Single PHP entry point for all /api/* requests.
 * React keeps its existing /api/... URLs while the old Node router is retired.
 */
$uri = (string) ($_SERVER['REQUEST_URI'] ?? '/api');
$path = (string) (parse_url($uri, PHP_URL_PATH) ?: '/');
$path = preg_replace('#^/api/?#', '/', $path) ?? '/';
$path = rtrim($path, '/') ?: '/';

$routes = [
    '/health' => __DIR__ . '/health.php',
    '/db-test' => __DIR__ . '/db-test.php',
];

if (isset($routes[$path])) {
    require $routes[$path];
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
http_response_code(501);

echo json_encode([
    'success' => false,
    'error' => 'Bu API uç noktası PHP aktarım planında henüz etkinleştirilmedi.',
    'path' => $path,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

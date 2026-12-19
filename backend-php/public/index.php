<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = rtrim((string) $path, '/') ?: '/';

$routes = [
    '/api/health' => dirname(__DIR__) . '/routes/system/health.php',
    '/api/demo-status' => dirname(__DIR__) . '/routes/system/demo-status.php',

    '/api/auth/login' => dirname(__DIR__) . '/routes/auth/login.php',
    '/api/auth/logout' => dirname(__DIR__) . '/routes/auth/logout.php',
    '/api/auth/session' => dirname(__DIR__) . '/routes/auth/session.php',
    '/api/auth/me' => dirname(__DIR__) . '/routes/auth/session.php',

    '/api/activities/catalog' => dirname(__DIR__) . '/routes/activities/catalog.php',
    '/api/activities/plans' => dirname(__DIR__) . '/routes/activities/plans.php',

    '/api/teacher/groups' => dirname(__DIR__) . '/routes/teacher/groups.php',
    '/api/teacher/students' => dirname(__DIR__) . '/routes/teacher/students.php',

    '/api/research/questions' => dirname(__DIR__) . '/routes/research/questions.php',
    '/api/research/observations' => dirname(__DIR__) . '/routes/research/observations.php',
    '/api/research/measurements' => dirname(__DIR__) . '/routes/research/measurements.php',
    '/api/research/reflections' => dirname(__DIR__) . '/routes/research/reflections.php',
    '/api/research/rubrics' => dirname(__DIR__) . '/routes/research/rubrics.php',
    '/api/research/map-points' => dirname(__DIR__) . '/routes/research/map-points.php',
    '/api/research/instructor-observations' => dirname(__DIR__) . '/routes/research/instructor-observations.php',
    '/api/research/context' => dirname(__DIR__) . '/routes/research/context.php',
    '/api/research/dimensions' => dirname(__DIR__) . '/routes/research/dimensions.php',
    '/api/research/participants' => dirname(__DIR__) . '/routes/research/participants.php',
    '/api/research/predictions' => dirname(__DIR__) . '/routes/research/predictions.php',

    '/api/admin/users' => dirname(__DIR__) . '/routes/admin/users.php',
    '/api/admin/schools' => dirname(__DIR__) . '/routes/admin/schools.php',
    '/api/admin/groups' => dirname(__DIR__) . '/routes/admin/groups.php',
    '/api/admin/activities' => dirname(__DIR__) . '/routes/admin/activities.php',
    '/api/admin/export' => dirname(__DIR__) . '/routes/admin/export.php',
    '/api/admin/export-data' => dirname(__DIR__) . '/routes/admin/export-data.php',
    '/api/admin/demo-data' => dirname(__DIR__) . '/routes/admin/demo-data.php',
    '/api/admin/demo-seed' => dirname(__DIR__) . '/routes/admin/demo-seed.php',
    '/api/admin/demo-audit' => dirname(__DIR__) . '/routes/admin/demo-audit.php',
];

if (isset($routes[$path]) && is_file($routes[$path])) {
    require $routes[$path];
    exit;
}

jsonResponse(404, [
    'success' => false,
    'error' => 'Endpoint not found.',
]);

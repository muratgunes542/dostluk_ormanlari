<?php
declare(strict_types=1);

if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Unauthorized']);
}

try {
    $db = getDatabaseConnection();
    $stmt = $db->query('SELECT id, code, name, description FROM learning_dimensions ORDER BY code');
    $dimensions = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse(200, ['dimensions' => $dimensions]);
} catch (Throwable $e) {
    respondDatabaseError('RESEARCH_DIMENSIONS', $e);
}

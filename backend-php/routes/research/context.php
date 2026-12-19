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
    $schoolVisibility = demoVisibilityClause('s');

    $school = null;
    if (!empty($user['school_id'])) {
        $stmtSchool = $db->prepare("SELECT id, name FROM schools s WHERE id = ? AND {$schoolVisibility} LIMIT 1");
        $stmtSchool->execute([$user['school_id']]);
        $schoolRow = $stmtSchool->fetch(PDO::FETCH_ASSOC);
        if (is_array($schoolRow)) {
            $school = $schoolRow;
        }
    }

    $stmtCores = $db->query('SELECT id, code, name FROM cores ORDER BY code');
    $cores = $stmtCores->fetchAll(PDO::FETCH_ASSOC);

    $stmtDims = $db->query('SELECT id, code, name, description FROM learning_dimensions ORDER BY code');
    $dimensions = $stmtDims->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse(200, [
        'school' => $school,
        'cores' => $cores,
        'dimensions' => $dimensions,
    ]);
} catch (Throwable $e) {
    respondDatabaseError('RESEARCH_CONTEXT', $e);
}

<?php
declare(strict_types=1);

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if ($user['role'] !== 'ADMIN') {
    jsonResponse(403, ['error' => 'Yalnızca ADMIN.']);
}
if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    $db = getDatabaseConnection();
    $stmt = $db->query(
        "SELECT a.id, a.action, a.metadata_json, a.created_at, u.name AS actor_name
         FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
         WHERE a.target_type IN ('demo_data', 'demo_environment')
         ORDER BY a.created_at DESC LIMIT 50"
    );
    jsonResponse(200, ['audit' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
} catch (Throwable $e) {
    respondDatabaseError('DEMO_AUDIT', $e);
}

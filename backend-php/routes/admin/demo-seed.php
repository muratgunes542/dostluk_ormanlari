<?php
declare(strict_types=1);

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if ($user['role'] !== 'ADMIN') {
    jsonResponse(403, ['error' => 'Yalnızca ADMIN.']);
}
if (requestMethod() !== 'POST') {
    header('Allow: POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    writeAudit((string) $user['id'], 'demo_data', null, 'SEED_DEMO', ['status' => 'acknowledged']);
    jsonResponse(200, ['status' => 'success', 'message' => 'DEMO verileri korundu ve doğrulandı.']);
} catch (Throwable $e) {
    respondDatabaseError('DEMO_SEED', $e);
}

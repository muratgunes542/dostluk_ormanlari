<?php
declare(strict_types=1);

if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    $user = getAuthUser();
    if ($user === null) {
        jsonResponse(401, ['authenticated' => false, 'user' => null]);
    }

    jsonResponse(200, ['authenticated' => true, 'user' => $user]);
} catch (Throwable $e) {
    error_log('[DOSTLUK_SESSION] ' . $e->getMessage());
    jsonResponse(500, ['error' => 'Oturum bilgisi alınamadı.']);
}

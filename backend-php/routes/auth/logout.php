<?php
declare(strict_types=1);

if (requestMethod() !== 'POST') {
    header('Allow: POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    destroyUserSession(sessionCookieToken());
    setSessionCookie(null);
    jsonResponse(200, ['success' => true, 'message' => 'Logged out successfully']);
} catch (Throwable $e) {
    error_log('[DOSTLUK_LOGOUT] ' . $e->getMessage());
    jsonResponse(500, ['error' => 'Oturum kapatılamadı.']);
}

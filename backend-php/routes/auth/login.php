<?php
declare(strict_types=1);

if (requestMethod() !== 'POST') {
    header('Allow: POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    $body = requestJson();
    $email = trim((string) ($body['email'] ?? ''));
    $password = trim((string) ($body['password'] ?? ''));

    if ($email === '' || $password === '') {
        jsonResponse(400, ['error' => 'Email and password are required']);
    }

    $db = getDatabaseConnection();
    $rows = $db->query(
        'SELECT * FROM users WHERE LOWER(email) = LOWER(?) AND is_active = 1 LIMIT 1',
        [strtolower($email)]
    )->fetchArray(\Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC);

    if ($rows === [] && preg_match('/^P-[A-Z0-9]{5}$/i', $email) === 1) {
        $rows = $db->query(
            'SELECT u.* FROM users u
             JOIN students st ON st.user_id = u.id
             JOIN student_participant_map pm ON pm.student_id = st.id
             WHERE UPPER(pm.participant_code) = UPPER(?) AND u.is_active = 1
             LIMIT 1',
            [$email]
        )->fetchArray(\Darkterminal\TursoHttp\LibSQL::LIBSQL_ASSOC);
    }

    if ($rows === [] || !verifyStoredPassword($password, (string) ($rows[0]['password_hash'] ?? ''))) {
        jsonResponse(401, ['error' => 'Invalid email or password']);
    }

    $user = $rows[0];
    if (($user['data_status'] ?? '') === 'DEMO'
        && ($user['role'] ?? '') !== 'ADMIN'
        && !isDemoEnvironmentVisible()) {
        jsonResponse(401, ['error' => 'DEMO ortamı şu anda gizli.']);
    }

    $token = createUserSession((string) $user['id']);
    setSessionCookie($token);

    jsonResponse(200, [
        'success' => true,
        'user' => [
            'id' => $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role'],
            'school_id' => $user['school_id'],
            'grade_level' => $user['grade_level'],
            'data_status' => $user['data_status'],
        ],
    ]);
} catch (Throwable $e) {
    error_log('[DOSTLUK_LOGIN] ' . $e->getMessage());
    jsonResponse(500, [
        'error' => 'Giriş hizmeti şu anda kullanılamıyor. Sunucu veya veritabanı bağlantısını kontrol edin.',
    ]);
}

<?php
declare(strict_types=1);

if (requestMethod() !== 'POST') {
    header('Allow: POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

try {
    $body = requestJson();
    $email = trim((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if ($email === '' || $password === '') {
        jsonResponse(400, ['error' => 'Email and password are required']);
    }

    $db = getDatabaseConnection();
    $hasActive = userHasIsActiveColumn();

    $stmt = $db->prepare(
        'SELECT * FROM users
         WHERE LOWER(email) = LOWER(?)
         LIMIT 1'
    );
    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user && preg_match('/^P-[A-Z0-9]{5}$/i', $email) === 1) {
        $stmt = $db->prepare(
            'SELECT u.*
             FROM users u
             JOIN students st ON st.user_id = u.id
             JOIN student_participant_map pm ON pm.student_id = st.id
             WHERE UPPER(pm.participant_code) = UPPER(?)
             LIMIT 1'
        );
        $stmt->execute([$email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
    }

    if (
        !is_array($user) ||
        ($hasActive && array_key_exists('is_active', $user) && (int) $user['is_active'] !== 1) ||
        !verifyStoredPassword($password, (string) ($user['password_hash'] ?? ''))
    ) {
        jsonResponse(401, ['error' => 'Invalid email or password']);
    }

    if (
        ($user['data_status'] ?? '') === 'DEMO' &&
        ($user['role'] ?? '') !== 'ADMIN' &&
        !isDemoEnvironmentVisible()
    ) {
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
            'data_status' => $user['data_status'] ?? 'REAL',
        ],
    ]);
} catch (Throwable $e) {
    error_log('[DOSTLUK_LOGIN] ' . $e->getMessage());

    jsonResponse(500, [
        'error' => 'Giriş hizmeti şu anda kullanılamıyor. Sunucu veya veritabanı bağlantısını kontrol edin.',
    ]);
}

<?php
declare(strict_types=1);

function verifyStoredPassword(string $password, string $storedHash): bool
{
    if (str_contains($storedHash, ':')) {
        [$saltHex, $expectedHex] = explode(':', $storedHash, 2);

        if (
            strlen($saltHex) !== 32 ||
            !ctype_xdigit($saltHex) ||
            strlen($expectedHex) !== 128 ||
            !ctype_xdigit($expectedHex) ||
            !function_exists('sodium_crypto_pwhash_scryptsalsa208sha256')
        ) {
            return false;
        }

        try {
            $derived = sodium_crypto_pwhash_scryptsalsa208sha256(
                64,
                $password,
                $saltHex,
                SODIUM_CRYPTO_PWHASH_SCRYPTSALSA208SHA256_OPSLIMIT_INTERACTIVE,
                SODIUM_CRYPTO_PWHASH_SCRYPTSALSA208SHA256_MEMLIMIT_INTERACTIVE
            );

            return hash_equals(strtolower($expectedHex), bin2hex($derived));
        } catch (Throwable) {
            return false;
        }
    }

    return password_verify($password, $storedHash);
}

function hashNewPassword(string $password): string
{
    $algorithm = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT;
    $hash = password_hash($password, $algorithm);

    if (!is_string($hash)) {
        throw new RuntimeException('Password hashing failed.');
    }

    return $hash;
}

function userHasIsActiveColumn(): bool
{
    static $hasColumn = null;
    if ($hasColumn !== null) {
        return $hasColumn;
    }
    try {
        $db = getDatabaseConnection();
        $cols = $db->query("PRAGMA table_info(users)")->fetchAll(PDO::FETCH_ASSOC);
        $hasColumn = false;
        foreach ($cols as $col) {
            if (($col['name'] ?? '') === 'is_active') {
                $hasColumn = true;
                break;
            }
        }
    } catch (Throwable) {
        $hasColumn = false;
    }
    return $hasColumn;
}

function createUserSession(string $userId): string
{
    $db = getDatabaseConnection();
    $hasActive = userHasIsActiveColumn();

    if ($hasActive) {
        $stmtUser = $db->prepare('SELECT id, is_active FROM users WHERE id = ? LIMIT 1');
        $stmtUser->execute([$userId]);
        $user = $stmtUser->fetch(PDO::FETCH_ASSOC);

        if (!is_array($user) || (array_key_exists('is_active', $user) && (int) $user['is_active'] !== 1)) {
            throw new RuntimeException('Cannot create session for inactive user.');
        }
    } else {
        $stmtUser = $db->prepare('SELECT id FROM users WHERE id = ? LIMIT 1');
        $stmtUser->execute([$userId]);
        if (!$stmtUser->fetch(PDO::FETCH_ASSOC)) {
            throw new RuntimeException('User not found.');
        }
    }

    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $expiresAt = gmdate('Y-m-d\TH:i:s\Z', time() + 86400);

    $stmt = $db->prepare(
        'INSERT INTO sessions (id, user_id, token_hash, expires_at)
         VALUES (?, ?, ?, ?)'
    );
    $stmt->execute([
        bin2hex(random_bytes(16)),
        $userId,
        $tokenHash,
        $expiresAt,
    ]);

    return $rawToken;
}

function destroyUserSession(string $rawToken): void
{
    if ($rawToken === '') {
        return;
    }

    $db = getDatabaseConnection();
    $stmt = $db->prepare('DELETE FROM sessions WHERE token_hash = ?');
    $stmt->execute([hash('sha256', $rawToken)]);
}

function getAuthUser(): ?array
{
    $rawToken = sessionCookieToken();

    if ($rawToken === '') {
        return null;
    }

    $db = getDatabaseConnection();
    $hasActive = userHasIsActiveColumn();
    $selectCols = $hasActive ? 'u.*' : 'u.id, u.name, u.email, u.role, u.school_id, u.grade_level, u.data_status';

    $stmt = $db->prepare(
        "SELECT {$selectCols}, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
         LIMIT 1"
    );
    $stmt->execute([hash('sha256', $rawToken)]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!is_array($row)) {
        return null;
    }

    $expiresAt = strtotime((string) ($row['expires_at'] ?? ''));

    if (
        ($hasActive && array_key_exists('is_active', $row) && (int) $row['is_active'] !== 1) ||
        $expiresAt === false ||
        $expiresAt <= time()
    ) {
        destroyUserSession($rawToken);
        return null;
    }

    return [
        'id' => (string) $row['id'],
        'name' => (string) $row['name'],
        'email' => (string) $row['email'],
        'role' => (string) $row['role'],
        'school_id' => $row['school_id'] === null ? null : (string) $row['school_id'],
        'grade_level' => $row['grade_level'] === null ? null : (string) $row['grade_level'],
        'data_status' => (string) ($row['data_status'] ?? 'REAL'),
    ];
}

function isDemoEnvironmentVisible(): bool
{
    try {
        $db = getDatabaseConnection();
        $stmt = $db->query(
            'SELECT is_visible FROM demo_environment_settings WHERE id = 1'
        );
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return (int) ($row['is_visible'] ?? 1) === 1;
    } catch (Throwable $e) {
        error_log('[DEMO_VISIBILITY] ' . $e->getMessage());
        return true;
    }
}

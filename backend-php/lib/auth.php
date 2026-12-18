<?php
declare(strict_types=1);

use Darkterminal\TursoHttp\LibSQL;

function verifyStoredPassword(string $password, string $storedHash): bool
{
    // Existing accounts use Node.js crypto.scryptSync(password, saltHex, 64)
    // and store the result as "saltHex:derivedKeyHex". PHP Sodium's raw
    // scrypt function uses the same scrypt parameters as Node's defaults.
    if (str_contains($storedHash, ':')) {
        [$saltHex, $expectedHex] = explode(':', $storedHash, 2);

        if (
            strlen($saltHex) !== 32
            || !ctype_xdigit($saltHex)
            || strlen($expectedHex) !== 128
            || !ctype_xdigit($expectedHex)
            || !function_exists('sodium_crypto_pwhash_scryptsalsa208sha256')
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

    // New passwords are stored with PHP password_hash (Argon2id when available).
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

function createUserSession(string $userId): string
{
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $expiresAt = gmdate('Y-m-d\TH:i:s\Z', time() + 86400);

    getDatabaseConnection()->execute(
        'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
        [bin2hex(random_bytes(16)), $userId, $tokenHash, $expiresAt]
    );

    return $rawToken;
}

function destroyUserSession(string $rawToken): void
{
    if ($rawToken === '') {
        return;
    }

    getDatabaseConnection()->execute(
        'DELETE FROM sessions WHERE token_hash = ?',
        [hash('sha256', $rawToken)]
    );
}

function getAuthUser(): ?array
{
    $rawToken = sessionCookieToken();
    if ($rawToken === '') {
        return null;
    }

    $db = getDatabaseConnection();
    $rows = $db->query(
        'SELECT u.id, u.name, u.email, u.role, u.school_id, u.grade_level, u.data_status,
                u.is_active, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
         LIMIT 1',
        [hash('sha256', $rawToken)]
    )->fetchArray(LibSQL::LIBSQL_ASSOC);

    if ($rows === []) {
        return null;
    }

    $row = $rows[0];
    $expiresAt = strtotime((string) ($row['expires_at'] ?? ''));

    if ((int) ($row['is_active'] ?? 1) !== 1 || $expiresAt === false || $expiresAt <= time()) {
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
        'data_status' => (string) $row['data_status'],
    ];
}

function isDemoEnvironmentVisible(): bool
{
    try {
        $rows = getDatabaseConnection()->query(
            'SELECT is_visible FROM demo_environment_settings WHERE id = 1'
        )->fetchArray(LibSQL::LIBSQL_ASSOC);

        return (int) ($rows[0]['is_visible'] ?? 1) === 1;
    } catch (Throwable) {
        // Preserve the existing API's fallback if the demo settings table is absent.
        return true;
    }
}

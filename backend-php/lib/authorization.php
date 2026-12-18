<?php
declare(strict_types=1);

use Darkterminal\TursoHttp\LibSQL;

function getManagementUser(): ?array
{
    return getAuthUser();
}

function demoVisibilityClause(string $alias): string
{
    if (preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $alias) !== 1) {
        throw new InvalidArgumentException('Invalid SQL table alias.');
    }

    return isDemoEnvironmentVisible() ? '1=1' : $alias . ".data_status <> 'DEMO'";
}

function getTeacherId(array $user): ?string
{
    if (($user['role'] ?? '') !== 'TEACHER') {
        return null;
    }

    $rows = getDatabaseConnection()->query(
        'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
        [$user['id']]
    )->fetchArray(LibSQL::LIBSQL_ASSOC);

    return isset($rows[0]['id']) ? (string) $rows[0]['id'] : null;
}

function canTeacherAccessGroup(array $user, string $groupId): bool
{
    if (($user['role'] ?? '') === 'ADMIN') {
        return true;
    }
    if (($user['role'] ?? '') !== 'TEACHER' || empty($user['school_id']) || $groupId === '') {
        return false;
    }

    $teacherId = getTeacherId($user);
    if ($teacherId === null) {
        return false;
    }

    $rows = getDatabaseConnection()->query(
        'SELECT pg.id
         FROM project_groups pg
         JOIN teachers t ON pg.teacher_id = t.id
         WHERE pg.id = ? AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
         LIMIT 1',
        [$groupId, $user['school_id'], $teacherId, $user['id']]
    )->fetchArray(LibSQL::LIBSQL_ASSOC);

    return $rows !== [];
}

function writeAudit(string $actorId, string $targetType, ?string $targetId, string $action, array $metadata = []): void
{
    getDatabaseConnection()->execute(
        'INSERT INTO audit_logs (id, actor_user_id, target_type, target_id, action, metadata_json)
         VALUES (?, ?, ?, ?, ?, ?)',
        [
            bin2hex(random_bytes(16)),
            $actorId,
            $targetType,
            $targetId,
            $action,
            json_encode($metadata, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]
    );
}

function respondDatabaseError(string $scope, Throwable $error): never
{
    $message = $error->getMessage();
    error_log('[' . $scope . '_DB] ' . $message);

    if (preg_match('/no such table: demo_environment_settings/i', $message)) {
        jsonResponse(503, ['error' => 'Bu DB’de 004_demo_environment migration’ı eksik; DEMO yönetim ayarı kullanılamıyor.']);
    }
    if (preg_match('/no such table: demo_purge_previews/i', $message)) {
        jsonResponse(503, ['error' => 'Bu DB’de 005_demo_purge_previews migration’ı eksik; temizleme önizlemesi oluşturulamıyor.']);
    }
    if (preg_match('/no such table: activity_plans|no such table: audit_logs|no such column: .*is_active/i', $message)) {
        jsonResponse(503, ['error' => 'Bu DB’de 003_management_and_scheduling migration’ı eksik; yönetim API’si bu şemayla çalışamaz.']);
    }
    if (preg_match('/no such column: .*data_status/i', $message)) {
        jsonResponse(503, ['error' => 'Bu DB’de 002_rubric_data_status migration’ı eksik.']);
    }

    jsonResponse(500, ['error' => 'Veritabanı isteği başarısız oldu. Sunucu logundaki SQL hata kaydını inceleyin.']);
}

<?php
declare(strict_types=1);

$actor = getManagementUser();
if ($actor === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if (!in_array($actor['role'], ['ADMIN', 'SCHOOL_ADMIN', 'TEACHER'], true)) {
    jsonResponse(403, ['error' => 'Kullanıcı yönetimi yetkiniz yok.']);
}

$db = getDatabaseConnection();
$method = requestMethod();
$roles = ['ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'DEMO_VIEWER'];

try {
    if ($method === 'GET') {
        if ($actor['role'] === 'TEACHER') {
            jsonResponse(403, ['error' => 'Öğretmen kullanıcı listesini yönetemez.']);
        }

        $auditUserId = trim((string) ($_GET['auditUserId'] ?? ''));
        if ($auditUserId !== '') {
            if ($actor['role'] !== 'ADMIN') {
                jsonResponse(403, ['error' => 'İşlem geçmişi yalnızca sistem yöneticisine açıktır.']);
            }
            $stmtLogs = $db->prepare(
                "SELECT a.id, a.actor_user_id, a.target_type, a.target_id, a.action, a.metadata_json, a.created_at, actor.name AS actor_name
                 FROM audit_logs a LEFT JOIN users actor ON actor.id = a.actor_user_id
                 WHERE a.target_type = 'user' AND a.target_id = ?
                 ORDER BY a.created_at DESC LIMIT 100"
            );
            $stmtLogs->execute([$auditUserId]);
            jsonResponse(200, ['audit' => $stmtLogs->fetchAll(PDO::FETCH_ASSOC)]);
        }

        $clauses = [demoVisibilityClause('u'), "(s.id IS NULL OR " . demoVisibilityClause('s') . ")"];
        $args = [];

        if ($actor['role'] === 'SCHOOL_ADMIN') {
            if (empty($actor['school_id'])) {
                jsonResponse(403, ['error' => 'Okul kapsamı tanımlı değil.']);
            }
            $clauses[] = "u.school_id = ? AND u.role = 'TEACHER'";
            $args[] = $actor['school_id'];
        }

        $q = trim((string) ($_GET['q'] ?? ''));
        if ($q !== '') {
            $clauses[] = '(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)';
            $lq = '%' . strtolower($q) . '%';
            $args[] = $lq;
            $args[] = $lq;
        }

        $role = trim((string) ($_GET['role'] ?? ''));
        if ($role !== '' && in_array($role, $roles, true)) {
            $clauses[] = 'u.role = ?';
            $args[] = $role;
        }

        $schoolId = trim((string) ($_GET['schoolId'] ?? ''));
        if ($schoolId !== '' && $actor['role'] === 'ADMIN') {
            $clauses[] = 'u.school_id = ?';
            $args[] = $schoolId;
        }

        $active = trim((string) ($_GET['active'] ?? ''));
        if ($active === '0' || $active === '1') {
            $clauses[] = 'u.is_active = ?';
            $args[] = (int) $active;
        }

        $sql = "SELECT u.id, u.name, u.email, u.role, u.school_id, u.grade_level, u.data_status, u.is_active, u.created_at, s.name AS school_name, pm.participant_code
                FROM users u
                LEFT JOIN schools s ON s.id = u.school_id
                LEFT JOIN students st ON st.user_id = u.id
                LEFT JOIN student_participant_map pm ON pm.student_id = st.id
                WHERE " . implode(' AND ', $clauses) . "
                ORDER BY u.name LIMIT 500";

        $stmt = $db->prepare($sql);
        $stmt->execute($args);
        $usersList = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['users' => $usersList]);
    }

    if ($method === 'POST') {
        $body = requestJson();
        $name = trim((string) ($body['name'] ?? ''));
        $email = trim((string) ($body['email'] ?? ''));
        $role = trim((string) ($body['role'] ?? ''));
        $schoolId = trim((string) ($body['schoolId'] ?? ''));
        $gradeLevel = trim((string) ($body['gradeLevel'] ?? ''));
        $groupId = trim((string) ($body['groupId'] ?? ''));
        $requestedStatus = trim((string) ($body['dataStatus'] ?? 'DEMO'));

        if ($actor['role'] === 'TEACHER' && ($role !== 'STUDENT' || $groupId === '' || !canTeacherAccessGroup($actor, $groupId))) {
            jsonResponse(403, ['error' => 'Öğretmen yalnızca kendi grubuna öğrenci ekleyebilir.']);
        }

        $targetSchool = $actor['role'] === 'ADMIN' ? ($schoolId !== '' ? $schoolId : null) : $actor['school_id'];
        $dataStatus = $actor['role'] === 'ADMIN' ? $requestedStatus : ($actor['data_status'] ?? 'DEMO');

        if (!in_array($role, $roles, true) || ($role !== 'STUDENT' && ($name === '' || $email === ''))) {
            jsonResponse(400, ['error' => 'Ad, e-posta ve geçerli rol zorunludur. Öğrenci hesabında kişisel ad ve e-posta alınmaz.']);
        }
        if ($actor['role'] === 'SCHOOL_ADMIN' && $role !== 'TEACHER') {
            jsonResponse(403, ['error' => 'Okul yöneticisi yalnızca öğretmen oluşturabilir.']);
        }
        if ($role !== 'ADMIN' && empty($targetSchool)) {
            jsonResponse(400, ['error' => 'Okul seçilmelidir.']);
        }

        if (!empty($targetSchool)) {
            $stmtSch = $db->prepare('SELECT is_active FROM schools WHERE id = ? LIMIT 1');
            $stmtSch->execute([$targetSchool]);
            $sch = $stmtSch->fetch(PDO::FETCH_ASSOC);
            if (!$sch || (int) $sch['is_active'] !== 1) {
                jsonResponse(400, ['error' => 'Aktif okul seçilmelidir.']);
            }
        }

        if (!in_array($dataStatus, ['REAL', 'DEMO', 'SYNTHETIC', 'TEST'], true)) {
            jsonResponse(400, ['error' => 'Geçersiz veri statüsü.']);
        }

        $participantCode = null;
        $participantGrade = $gradeLevel !== '' ? $gradeLevel : null;

        if ($role === 'STUDENT') {
            if ($groupId === '') jsonResponse(400, ['error' => 'Öğrenci hesabı için proje grubu seçilmelidir.']);
            $stmtGrp = $db->prepare('SELECT id, school_id, grade_level FROM project_groups WHERE id = ? LIMIT 1');
            $stmtGrp->execute([$groupId]);
            $group = $stmtGrp->fetch(PDO::FETCH_ASSOC);
            if (!$group || $group['school_id'] !== $targetSchool) {
                jsonResponse(400, ['error' => 'Grup seçilen okula ait olmalıdır.']);
            }
            $participantGrade = (string) $group['grade_level'];

            for ($attempt = 0; $attempt < 5 && $participantCode === null; $attempt++) {
                $code = 'P-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
                $stmtCheck = $db->prepare('SELECT 1 FROM student_participant_map WHERE participant_code = ? LIMIT 1');
                $stmtCheck->execute([$code]);
                if (!$stmtCheck->fetch(PDO::FETCH_ASSOC)) {
                    $participantCode = $code;
                }
            }
            if ($participantCode === null) jsonResponse(500, ['error' => 'Katılımcı kodu oluşturulamadı.']);
        }

        $targetName = $role === 'STUDENT' ? "Katılımcı {$participantCode}" : $name;
        $targetEmail = $role === 'STUDENT' ? strtolower($participantCode) . '@participant.invalid' : strtolower($email);
        $id = bin2hex(random_bytes(16));
        $tempPass = bin2hex(random_bytes(8));
        $passwordHash = hashNewPassword($tempPass);

        $stmtIns = $db->prepare(
            'INSERT INTO users (id, name, email, password_hash, role, school_id, grade_level, data_status, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
        );
        $stmtIns->execute([$id, $targetName, $targetEmail, $passwordHash, $role, $targetSchool, $participantGrade, $dataStatus]);

        if ($role === 'TEACHER') {
            $stmtT = $db->prepare('INSERT INTO teachers (id, user_id, branch, role, data_status) VALUES (?, ?, ?, ?, ?)');
            $stmtT->execute([bin2hex(random_bytes(16)), $id, 'Belirtilmedi', 'Teacher', $dataStatus]);
        }
        if ($role === 'STUDENT') {
            $studentId = bin2hex(random_bytes(16));
            $stmtSt = $db->prepare('INSERT INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, 0, ?)');
            $stmtSt->execute([$studentId, $id, $groupId, $participantCode, $participantGrade, $dataStatus]);

            $stmtMap = $db->prepare('INSERT INTO student_participant_map (student_id, participant_code) VALUES (?, ?)');
            $stmtMap->execute([$studentId, $participantCode]);
        }

        writeAudit((string) $actor['id'], 'user', $id, 'created', ['role' => $role, 'school_id' => $targetSchool]);

        jsonResponse(201, [
            'user' => [
                'id' => $id,
                'name' => $targetName,
                'email' => $targetEmail,
                'role' => $role,
                'school_id' => $targetSchool,
                'participant_code' => $participantCode,
            ],
            'temporaryPassword' => $tempPass,
            'participantCode' => $participantCode,
        ]);
    }

    if (in_array($method, ['PUT', 'PATCH'], true)) {
        if ($actor['role'] === 'TEACHER') {
            jsonResponse(403, ['error' => 'Öğretmen yönetim işlemi yapamaz.']);
        }
        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $action = trim((string) ($body['action'] ?? ''));

        if ($id === '') jsonResponse(400, ['error' => 'Kullanıcı ID zorunludur.']);

        $stmtFound = $db->prepare('SELECT id, role, school_id, data_status FROM users WHERE id = ? LIMIT 1');
        $stmtFound->execute([$id]);
        $target = $stmtFound->fetch(PDO::FETCH_ASSOC);

        if (!$target) jsonResponse(404, ['error' => 'Kullanıcı bulunamadı.']);
        if ($target['role'] === 'ADMIN') {
            jsonResponse(403, ['error' => 'Mevcut ADMIN hesabı bu arayüzden değiştirilemez.']);
        }
        if (!canManageSchool($actor, $target['school_id'])) {
            jsonResponse(403, ['error' => 'Başka okul kullanıcısı yönetilemez.']);
        }

        if ($action === 'reset-password') {
            $tempPass = bin2hex(random_bytes(8));
            $stmtReset = $db->prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
            $stmtReset->execute([hashNewPassword($tempPass), $id]);

            $stmtDelSess = $db->prepare('DELETE FROM sessions WHERE user_id = ?');
            $stmtDelSess->execute([$id]);

            writeAudit((string) $actor['id'], 'user', $id, 'password_reset');
            jsonResponse(200, ['temporaryPassword' => $tempPass]);
        }

        if ($action === 'assign-group') {
            $groupId = trim((string) ($body['groupId'] ?? ''));
            if (!in_array($target['role'], ['TEACHER', 'STUDENT'], true) || $groupId === '') {
                jsonResponse(400, ['error' => 'Öğretmen/öğrenci ve grup seçilmelidir.']);
            }
            $stmtGrp = $db->prepare('SELECT id, school_id FROM project_groups WHERE id = ? LIMIT 1');
            $stmtGrp->execute([$groupId]);
            $group = $stmtGrp->fetch(PDO::FETCH_ASSOC);

            if (!$group || $group['school_id'] !== $target['school_id']) {
                jsonResponse(403, ['error' => 'Grup öğretmenin okuluna ait olmalıdır.']);
            }

            if ($target['role'] === 'STUDENT') {
                $stmtAssign = $db->prepare('UPDATE students SET group_id = ?, grade_level = (SELECT grade_level FROM project_groups WHERE id = ?) WHERE user_id = ?');
                $stmtAssign->execute([$groupId, $groupId, $id]);
                writeAudit((string) $actor['id'], 'user', $id, 'group_assigned', ['group_id' => $groupId]);
                jsonResponse(200, ['success' => true]);
            }

            $stmtT = $db->prepare('SELECT id FROM teachers WHERE user_id = ? LIMIT 1');
            $stmtT->execute([$id]);
            $teacher = $stmtT->fetch(PDO::FETCH_ASSOC);
            if (!$teacher) jsonResponse(409, ['error' => 'Öğretmen profili bulunamadı.']);

            $stmtAssignT = $db->prepare('UPDATE project_groups SET teacher_id = ? WHERE id = ?');
            $stmtAssignT->execute([$teacher['id'], $groupId]);
            writeAudit((string) $actor['id'], 'user', $id, 'group_assigned', ['group_id' => $groupId]);
            jsonResponse(200, ['success' => true]);
        }

        $nextRole = trim((string) ($body['role'] ?? $target['role']));
        $nextSchool = $actor['role'] === 'SCHOOL_ADMIN' ? $actor['school_id'] : (array_key_exists('schoolId', $body) ? $body['schoolId'] : $target['school_id']);
        $name = isset($body['name']) ? trim((string) $body['name']) : null;
        $email = isset($body['email']) ? trim(strtolower((string) $body['email'])) : null;
        $gradeLevel = isset($body['gradeLevel']) ? trim((string) $body['gradeLevel']) : null;
        $isActive = isset($body['isActive']) ? (bool) $body['isActive'] : null;

        if (!in_array($nextRole, $roles, true)) jsonResponse(400, ['error' => 'Geçersiz rol.']);
        if ($nextRole !== 'ADMIN' && empty($nextSchool)) jsonResponse(400, ['error' => 'Bu rol için okul zorunludur.']);

        $stmtUpdUser = $db->prepare(
            'UPDATE users SET
                name = COALESCE(?, name),
                email = COALESCE(?, email),
                role = ?,
                school_id = ?,
                grade_level = COALESCE(?, grade_level),
                is_active = COALESCE(?, is_active),
                updated_at = CURRENT_TIMESTAMP
             WHERE id = ?'
        );
        $stmtUpdUser->execute([
            $name !== '' ? $name : null,
            $email !== '' ? $email : null,
            $nextRole,
            $nextSchool,
            $gradeLevel !== '' ? $gradeLevel : null,
            $isActive === null ? null : ($isActive ? 1 : 0),
            $id
        ]);

        if ($isActive === false) {
            $stmtDelSess = $db->prepare('DELETE FROM sessions WHERE user_id = ?');
            $stmtDelSess->execute([$id]);
        }

        writeAudit((string) $actor['id'], 'user', $id, $isActive === false ? 'deactivated' : 'updated', ['role' => $nextRole, 'school_id' => $nextSchool]);
        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, PUT, PATCH');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'UNIQUE')) {
        jsonResponse(409, ['error' => 'Bu e-posta zaten kayıtlı.']);
    }
    respondDatabaseError('ADMIN_USERS', $e);
}

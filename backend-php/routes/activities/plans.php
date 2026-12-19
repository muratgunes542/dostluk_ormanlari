<?php
declare(strict_types=1);

$user = getManagementUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}

$db = getDatabaseConnection();
$method = requestMethod();

try {
    if ($method === 'GET') {
        $clauses = [
            demoVisibilityClause('p'),
            demoVisibilityClause('a'),
            demoVisibilityClause('s'),
            demoVisibilityClause('u'),
            '(g.id IS NULL OR ' . demoVisibilityClause('g') . ')',
        ];
        $args = [];

        if ($user['role'] === 'SCHOOL_ADMIN') {
            $clauses[] = 'p.school_id = ?';
            $args[] = $user['school_id'];
        } elseif ($user['role'] === 'TEACHER') {
            $clauses[] = 'p.teacher_user_id = ?';
            $args[] = $user['id'];
        } elseif ($user['role'] === 'DEMO_VIEWER') {
            $clauses[] = "p.data_status = 'DEMO'";
        } elseif ($user['role'] === 'STUDENT') {
            jsonResponse(403, ['error' => 'Takvim erişimi yok.']);
        }

        $from = trim((string) ($_GET['from'] ?? ''));
        $to = trim((string) ($_GET['to'] ?? ''));
        $schoolId = trim((string) ($_GET['schoolId'] ?? ''));
        $teacherId = trim((string) ($_GET['teacherId'] ?? ''));
        $groupId = trim((string) ($_GET['groupId'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));

        if ($from !== '') {
            $clauses[] = 'p.ends_at >= ?';
            $args[] = $from;
        }
        if ($to !== '') {
            $clauses[] = 'p.starts_at <= ?';
            $args[] = $to;
        }
        if ($schoolId !== '' && $user['role'] === 'ADMIN') {
            $clauses[] = 'p.school_id = ?';
            $args[] = $schoolId;
        }
        if ($teacherId !== '' && $user['role'] === 'ADMIN') {
            $clauses[] = 'p.teacher_user_id = ?';
            $args[] = $teacherId;
        }
        if ($groupId !== '') {
            $clauses[] = 'p.group_id = ?';
            $args[] = $groupId;
        }
        if ($status !== '') {
            $clauses[] = 'p.status = ?';
            $args[] = $status;
        }

        $sql = 'SELECT p.*, a.name AS activity_name, a.code AS activity_code,
                    s.name AS school_name, g.name AS group_name, u.name AS teacher_name
             FROM activity_plans p
             JOIN activities a ON a.id = p.activity_id
             JOIN schools s ON s.id = p.school_id
             LEFT JOIN project_groups g ON g.id = p.group_id
             JOIN users u ON u.id = p.teacher_user_id
             WHERE ' . implode(' AND ', $clauses) . '
             ORDER BY p.starts_at
             LIMIT 1000';

        $stmt = $db->prepare($sql);
        $stmt->execute($args);
        $plans = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['plans' => $plans]);
    }

    if (!in_array($user['role'], ['ADMIN', 'SCHOOL_ADMIN', 'TEACHER'], true)) {
        jsonResponse(403, ['error' => 'Planlama yetkiniz yok.']);
    }
    if (!in_array($method, ['POST', 'PUT', 'PATCH'], true)) {
        header('Allow: GET, POST, PUT, PATCH');
        jsonResponse(405, ['error' => 'Method not allowed']);
    }

    $body = requestJson();
    if ($method === 'POST') {
        $id = bin2hex(random_bytes(16));
        $start = strtotime((string) ($body['startsAt'] ?? ''));
        $end = strtotime((string) ($body['endsAt'] ?? ''));

        if (empty($body['activityId']) || empty($body['schoolId'])
            || $start === false || $end === false || $end <= $start) {
            jsonResponse(400, ['error' => 'Etkinlik, okul ve geçerli başlangıç/bitiş zamanı gereklidir.']);
        }

        $schoolId = (string) $body['schoolId'];
        if ($user['role'] === 'SCHOOL_ADMIN' && $schoolId !== $user['school_id']) {
            jsonResponse(403, ['error' => 'Başka okul için plan oluşturulamaz.']);
        }

        $stmtSchool = $db->prepare('SELECT is_active FROM schools WHERE id = ?');
        $stmtSchool->execute([$schoolId]);
        $schoolRows = $stmtSchool->fetchAll(PDO::FETCH_ASSOC);

        if ($schoolRows === [] || (int) $schoolRows[0]['is_active'] !== 1) {
            jsonResponse(400, ['error' => 'Aktif okul seçilmelidir.']);
        }

        $groupId = !empty($body['groupId']) ? (string) $body['groupId'] : null;
        if ($user['role'] === 'TEACHER'
            && ($groupId === null || !canTeacherAccessGroup($user, $groupId))) {
            jsonResponse(403, ['error' => 'Yalnızca yetkili grubunuz için plan oluşturabilirsiniz.']);
        }

        $teacherId = $user['role'] === 'TEACHER'
            ? (string) $user['id']
            : (string) ($body['teacherUserId'] ?? $user['id']);

        $stmtTeacher = $db->prepare('SELECT id, school_id, role, is_active FROM users WHERE id = ?');
        $stmtTeacher->execute([$teacherId]);
        $teacherRows = $stmtTeacher->fetchAll(PDO::FETCH_ASSOC);

        if ($teacherRows === [] || $teacherRows[0]['role'] !== 'TEACHER'
            || (int) $teacherRows[0]['is_active'] !== 1
            || $teacherRows[0]['school_id'] !== $schoolId) {
            jsonResponse(400, ['error' => 'Sorumlu öğretmen aynı okulda aktif olmalıdır.']);
        }

        if ($groupId !== null) {
            $stmtGroup = $db->prepare('SELECT id, school_id FROM project_groups WHERE id = ?');
            $stmtGroup->execute([$groupId]);
            $groupRows = $stmtGroup->fetchAll(PDO::FETCH_ASSOC);

            if ($groupRows === [] || $groupRows[0]['school_id'] !== $schoolId) {
                jsonResponse(400, ['error' => 'Grup seçilen okula ait olmalıdır.']);
            }
        }

        $startsAt = gmdate('Y-m-d\TH:i:s\Z', $start);
        $endsAt = gmdate('Y-m-d\TH:i:s\Z', $end);

        $stmtTeacherCol = $db->prepare(
            "SELECT id FROM activity_plans
             WHERE teacher_user_id = ? AND status != 'IPTAL'
               AND starts_at < ? AND ends_at > ?"
        );
        $stmtTeacherCol->execute([$teacherId, $endsAt, $startsAt]);
        $teacherCollision = $stmtTeacherCol->fetchAll(PDO::FETCH_ASSOC);

        if ($teacherCollision !== []) {
            jsonResponse(409, [
                'error' => 'Sorumlu öğretmen bu saat aralığında başka bir uygulamaya atanmış.',
                'conflictId' => $teacherCollision[0]['id'],
            ]);
        }

        $stmtSchoolCol = $db->prepare(
            "SELECT id FROM activity_plans
             WHERE school_id = ? AND status != 'IPTAL'
               AND starts_at < ? AND ends_at > ?"
        );
        $stmtSchoolCol->execute([$schoolId, $endsAt, $startsAt]);
        $schoolCollision = $stmtSchoolCol->fetchAll(PDO::FETCH_ASSOC);

        if ($schoolCollision !== []) {
            jsonResponse(409, [
                'error' => 'Bu okul için saat aralığında başka etkinlik var.',
                'conflictId' => $schoolCollision[0]['id'],
            ]);
        }

        $stmtInsert = $db->prepare(
            'INSERT INTO activity_plans
             (id, activity_id, school_id, group_id, teacher_user_id, assistant_name,
              participant_group, starts_at, ends_at, status, notes, data_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmtInsert->execute([
            $id,
            $body['activityId'],
            $schoolId,
            $groupId,
            $teacherId,
            $body['assistantName'] ?? null,
            $body['participantGroup'] ?? null,
            $startsAt,
            $endsAt,
            $body['status'] ?? 'PLANLANDI',
            $body['notes'] ?? null,
            $user['data_status'],
        ]);

        writeAudit((string) $user['id'], 'activity_plan', $id, 'created', [
            'school_id' => $schoolId,
            'group_id' => $groupId,
        ]);
        jsonResponse(201, ['id' => $id]);
    }

    $id = trim((string) ($body['id'] ?? ''));
    if ($id === '') {
        jsonResponse(400, ['error' => 'Plan ID zorunludur.']);
    }

    $stmtExisting = $db->prepare('SELECT * FROM activity_plans WHERE id = ?');
    $stmtExisting->execute([$id]);
    $existingRows = $stmtExisting->fetchAll(PDO::FETCH_ASSOC);

    if ($existingRows === []) {
        jsonResponse(404, ['error' => 'Plan bulunamadı.']);
    }
    $plan = $existingRows[0];

    if ($user['role'] === 'SCHOOL_ADMIN' && $plan['school_id'] !== $user['school_id']) {
        jsonResponse(403, ['error' => 'Başka okul planı değiştirilemez.']);
    }
    if ($user['role'] === 'TEACHER'
        && ($plan['teacher_user_id'] !== $user['id']
            || empty($plan['group_id'])
            || !canTeacherAccessGroup($user, (string) $plan['group_id']))) {
        jsonResponse(403, ['error' => 'Bu planı değiştirme yetkiniz yok.']);
    }

    $status = $body['status'] ?? null;
    if ($status !== null && !in_array($status, ['PLANLANDI', 'DEVAM_EDIYOR', 'TAMAMLANDI', 'IPTAL'], true)) {
        jsonResponse(400, ['error' => 'Geçersiz durum.']);
    }

    $schoolId = (string) ($body['schoolId'] ?? $plan['school_id']);
    $activityId = (string) ($body['activityId'] ?? $plan['activity_id']);
    $groupId = array_key_exists('groupId', $body)
        ? ($body['groupId'] === null || $body['groupId'] === '' ? null : (string) $body['groupId'])
        : ($plan['group_id'] === null ? null : (string) $plan['group_id']);
    $teacherId = (string) ($body['teacherUserId'] ?? $plan['teacher_user_id']);

    if ($user['role'] === 'TEACHER'
        && ($schoolId !== $plan['school_id'] || $teacherId !== $user['id'] || $groupId !== $plan['group_id'])) {
        jsonResponse(403, ['error' => 'Öğretmen planın okul, sorumlu ve grup ilişkisini değiştiremez.']);
    }
    if ($user['role'] === 'SCHOOL_ADMIN' && $schoolId !== $user['school_id']) {
        jsonResponse(403, ['error' => 'Başka okul için plan güncellenemez.']);
    }

    $start = strtotime((string) ($body['startsAt'] ?? $plan['starts_at']));
    $end = strtotime((string) ($body['endsAt'] ?? $plan['ends_at']));
    if ($start === false || $end === false || $end <= $start) {
        jsonResponse(400, ['error' => 'Geçerli tarih aralığı girin; bitiş başlangıçtan sonra olmalıdır.']);
    }

    $stmtSchool2 = $db->prepare('SELECT is_active FROM schools WHERE id = ?');
    $stmtSchool2->execute([$schoolId]);
    $schoolRows = $stmtSchool2->fetchAll(PDO::FETCH_ASSOC);

    if ($schoolRows === [] || (int) $schoolRows[0]['is_active'] !== 1) {
        jsonResponse(400, ['error' => 'Aktif okul seçilmelidir.']);
    }

    $stmtAct = $db->prepare('SELECT id FROM activities WHERE id = ?');
    $stmtAct->execute([$activityId]);
    $activityRows = $stmtAct->fetchAll(PDO::FETCH_ASSOC);

    if ($activityRows === []) {
        jsonResponse(400, ['error' => 'Etkinlik bulunamadı.']);
    }

    $stmtTeacher2 = $db->prepare('SELECT id, school_id, role, is_active FROM users WHERE id = ?');
    $stmtTeacher2->execute([$teacherId]);
    $teacherRows = $stmtTeacher2->fetchAll(PDO::FETCH_ASSOC);

    if ($teacherRows === [] || $teacherRows[0]['role'] !== 'TEACHER'
        || (int) $teacherRows[0]['is_active'] !== 1
        || $teacherRows[0]['school_id'] !== $schoolId) {
        jsonResponse(400, ['error' => 'Sorumlu öğretmen aynı okulda aktif olmalıdır.']);
    }

    if ($groupId !== null) {
        $stmtGroup2 = $db->prepare('SELECT id, school_id FROM project_groups WHERE id = ?');
        $stmtGroup2->execute([$groupId]);
        $groupRows = $stmtGroup2->fetchAll(PDO::FETCH_ASSOC);

        if ($groupRows === [] || $groupRows[0]['school_id'] !== $schoolId) {
            jsonResponse(400, ['error' => 'Grup seçilen okula ait olmalıdır.']);
        }
        if ($user['role'] === 'TEACHER' && !canTeacherAccessGroup($user, $groupId)) {
            jsonResponse(403, ['error' => 'Gruba erişim yetkiniz yok.']);
        }
    }

    $startsAt = gmdate('Y-m-d\TH:i:s\Z', $start);
    $endsAt = gmdate('Y-m-d\TH:i:s\Z', $end);

    if (($status ?? $plan['status']) !== 'IPTAL') {
        $stmtTeacherCol2 = $db->prepare(
            "SELECT id FROM activity_plans
             WHERE teacher_user_id = ? AND id != ? AND status != 'IPTAL'
               AND starts_at < ? AND ends_at > ?"
        );
        $stmtTeacherCol2->execute([$teacherId, $id, $endsAt, $startsAt]);
        $teacherCollision = $stmtTeacherCol2->fetchAll(PDO::FETCH_ASSOC);

        if ($teacherCollision !== []) {
            jsonResponse(409, [
                'error' => 'Sorumlu öğretmen bu saatte başka bir uygulamaya atanmış.',
                'conflictId' => $teacherCollision[0]['id'],
            ]);
        }

        $stmtSchoolCol2 = $db->prepare(
            "SELECT id FROM activity_plans
             WHERE school_id = ? AND id != ? AND status != 'IPTAL'
               AND starts_at < ? AND ends_at > ?"
        );
        $stmtSchoolCol2->execute([$schoolId, $id, $endsAt, $startsAt]);
        $schoolCollision = $stmtSchoolCol2->fetchAll(PDO::FETCH_ASSOC);

        if ($schoolCollision !== []) {
            jsonResponse(409, [
                'error' => 'Okul takviminde saat çakışması var.',
                'conflictId' => $schoolCollision[0]['id'],
            ]);
        }
    }

    $stmtUpdate = $db->prepare(
        'UPDATE activity_plans
         SET activity_id = ?, school_id = ?, group_id = ?, teacher_user_id = ?,
             starts_at = ?, ends_at = ?, status = COALESCE(?, status),
             notes = COALESCE(?, notes), completion_notes = COALESCE(?, completion_notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?'
    );
    $stmtUpdate->execute([
        $activityId,
        $schoolId,
        $groupId,
        $teacherId,
        $startsAt,
        $endsAt,
        $status,
        $body['notes'] ?? null,
        $body['completionNotes'] ?? null,
        $id,
    ]);

    writeAudit((string) $user['id'], 'activity_plan', $id, 'updated', [
        'status' => $status,
        'school_id' => $schoolId,
        'group_id' => $groupId,
    ]);

    jsonResponse(200, ['success' => true]);
} catch (Throwable $e) {
    respondDatabaseError('ACTIVITY_PLANS', $e);
}

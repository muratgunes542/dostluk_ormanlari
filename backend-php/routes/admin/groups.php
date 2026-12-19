<?php
declare(strict_types=1);

$actor = getManagementUser();
if ($actor === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if (!in_array($actor['role'], ['ADMIN', 'SCHOOL_ADMIN'], true)) {
    jsonResponse(403, ['error' => 'Grup yönetimi yetkiniz yok.']);
}

$db = getDatabaseConnection();
$method = requestMethod();

try {
    if ($method === 'GET') {
        if ($actor['role'] === 'SCHOOL_ADMIN' && empty($actor['school_id'])) {
            jsonResponse(403, ['error' => 'Okul kapsamı tanımlı değil.']);
        }

        $school = $actor['role'] === 'SCHOOL_ADMIN' ? (string) $actor['school_id'] : trim((string) ($_GET['schoolId'] ?? ''));

        $gv = demoVisibilityClause('g');
        $sv = demoVisibilityClause('st');
        $svis = demoVisibilityClause('s');
        $uvis = "(u.id IS NULL OR " . demoVisibilityClause('u') . ")";

        $clauses = [$gv, $svis, $uvis];
        $args = [];

        if ($school !== '') {
            $clauses[] = 'g.school_id = ?';
            $args[] = $school;
        }

        $sql = "SELECT g.id, g.school_id, g.teacher_id, g.name, g.grade_level, g.data_status,
                       t.user_id AS teacher_user_id, u.name AS teacher_name, s.name AS school_name,
                       (SELECT COUNT(*) FROM students st WHERE st.group_id = g.id AND {$sv}) AS student_count
                FROM project_groups g
                JOIN schools s ON s.id = g.school_id
                LEFT JOIN teachers t ON t.id = g.teacher_id
                LEFT JOIN users u ON u.id = t.user_id
                WHERE " . implode(' AND ', $clauses) . "
                ORDER BY s.name, g.name";

        $stmt = $db->prepare($sql);
        $stmt->execute($args);
        $groups = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['groups' => $groups]);
    }

    if ($method === 'POST') {
        $body = requestJson();
        $name = trim((string) ($body['name'] ?? ''));
        $schoolId = trim((string) ($body['schoolId'] ?? ''));
        $gradeLevel = trim((string) ($body['gradeLevel'] ?? ''));
        $dataStatus = trim((string) ($body['dataStatus'] ?? 'DEMO'));

        if ($name === '' || $schoolId === '' || !in_array($gradeLevel, ['5-6', '7-8'], true)) {
            jsonResponse(400, ['error' => 'Grup adı, okul ve sınıf düzeyi zorunludur.']);
        }
        if ($actor['role'] === 'SCHOOL_ADMIN' && $schoolId !== $actor['school_id']) {
            jsonResponse(403, ['error' => 'Başka okulda grup oluşturulamaz.']);
        }

        $stmtSch = $db->prepare('SELECT is_active FROM schools WHERE id = ? LIMIT 1');
        $stmtSch->execute([$schoolId]);
        $school = $stmtSch->fetch(PDO::FETCH_ASSOC);

        if (!$school || (int) $school['is_active'] !== 1) {
            jsonResponse(400, ['error' => 'Aktif okul seçilmelidir.']);
        }

        $id = bin2hex(random_bytes(16));
        $stmtIns = $db->prepare('INSERT INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, NULL, ?, ?, ?)');
        $stmtIns->execute([$id, $schoolId, $name, $gradeLevel, $dataStatus]);

        writeAudit((string) $actor['id'], 'group', $id, 'created', ['school_id' => $schoolId]);
        jsonResponse(201, ['id' => $id]);
    }

    if ($method === 'PUT') {
        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Grup ID zorunludur.']);
        }

        $stmtRow = $db->prepare('SELECT school_id FROM project_groups WHERE id = ? LIMIT 1');
        $stmtRow->execute([$id]);
        $row = $stmtRow->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            jsonResponse(404, ['error' => 'Grup bulunamadı.']);
        }
        if ($actor['role'] === 'SCHOOL_ADMIN' && $row['school_id'] !== $actor['school_id']) {
            jsonResponse(403, ['error' => 'Başka okul grubu değiştirilemez.']);
        }

        if (array_key_exists('teacherUserId', $body)) {
            $teacherUserId = $body['teacherUserId'] !== null ? trim((string) $body['teacherUserId']) : null;
            $teacherId = null;

            if ($teacherUserId !== null && $teacherUserId !== '') {
                $stmtT = $db->prepare(
                    "SELECT t.id FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.user_id = ? AND u.school_id = ? AND u.role = 'TEACHER' AND u.is_active = 1 LIMIT 1"
                );
                $stmtT->execute([$teacherUserId, $row['school_id']]);
                $teacherObj = $stmtT->fetch(PDO::FETCH_ASSOC);

                if (!$teacherObj) {
                    jsonResponse(400, ['error' => 'Öğretmen aynı okulda aktif olmalıdır.']);
                }
                $teacherId = $teacherObj['id'];
            }

            $stmtAss = $db->prepare('UPDATE project_groups SET teacher_id = ? WHERE id = ?');
            $stmtAss->execute([$teacherId, $id]);
        }

        $name = isset($body['name']) ? trim((string) $body['name']) : null;
        $gradeLevel = isset($body['gradeLevel']) ? trim((string) $body['gradeLevel']) : null;

        if ($name !== null || $gradeLevel !== null) {
            $stmtUpd = $db->prepare('UPDATE project_groups SET name = COALESCE(?, name), grade_level = COALESCE(?, grade_level) WHERE id = ?');
            $stmtUpd->execute([$name !== '' ? $name : null, $gradeLevel !== '' ? $gradeLevel : null, $id]);
        }

        writeAudit((string) $actor['id'], 'group', $id, 'updated');
        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, PUT');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('ADMIN_GROUPS', $e);
}

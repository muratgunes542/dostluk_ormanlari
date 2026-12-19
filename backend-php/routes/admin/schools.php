<?php
declare(strict_types=1);

$actor = getManagementUser();
if ($actor === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if (!in_array($actor['role'], ['ADMIN', 'SCHOOL_ADMIN'], true)) {
    jsonResponse(403, ['error' => 'Okul yönetimi yetkiniz yok.']);
}

$db = getDatabaseConnection();
$method = requestMethod();

try {
    if ($method === 'GET') {
        if ($actor['role'] === 'SCHOOL_ADMIN' && empty($actor['school_id'])) {
            jsonResponse(403, ['error' => 'Okul kapsamı tanımlı değil.']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        $whereId = $actor['role'] === 'SCHOOL_ADMIN' ? (string) $actor['school_id'] : $id;

        $schoolVisible = demoVisibilityClause('s');
        $groupVisible = demoVisibilityClause('g');
        $userVisible = demoVisibilityClause('u');
        $planVisible = demoVisibilityClause('p');
        $stuVisible = demoVisibilityClause('st');

        $sql = "SELECT s.*,
                    (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id AND u.role = 'TEACHER' AND u.is_active = 1 AND {$userVisible}) AS teacher_count,
                    (SELECT COUNT(*) FROM project_groups g WHERE g.school_id = s.id AND {$groupVisible}) AS group_count,
                    (SELECT COUNT(*) FROM students st JOIN project_groups g ON st.group_id = g.id WHERE g.school_id = s.id AND {$groupVisible} AND {$stuVisible}) AS student_count,
                    (SELECT COUNT(*) FROM activity_plans p WHERE p.school_id = s.id AND {$planVisible}) AS plan_count
                FROM schools s
                WHERE {$schoolVisible}" . ($whereId !== '' ? ' AND s.id = ?' : '') . ' ORDER BY s.name';

        $args = $whereId !== '' ? [$whereId] : [];
        $stmt = $db->prepare($sql);
        $stmt->execute($args);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if ($id !== '' && $rows === []) {
            jsonResponse(404, ['error' => 'Okul bulunamadı.']);
        }

        if ($id !== '') {
            $school = $rows[0];
            $schoolId = (string) $school['id'];

            $stmtGroups = $db->prepare("SELECT id, name, grade_level, data_status FROM project_groups WHERE school_id = ? AND {$groupVisible} ORDER BY name");
            $stmtGroups->execute([$schoolId]);

            $stmtTeachers = $db->prepare("SELECT id, name, email, is_active FROM users WHERE school_id = ? AND role = 'TEACHER' AND {$userVisible} ORDER BY name");
            $stmtTeachers->execute([$schoolId]);

            $stmtPlans = $db->prepare("SELECT p.id, p.starts_at, p.ends_at, p.status, a.name AS activity_name, u.name AS teacher_name FROM activity_plans p JOIN activities a ON a.id = p.activity_id JOIN users u ON u.id = p.teacher_user_id WHERE p.school_id = ? AND {$planVisible} ORDER BY p.starts_at DESC LIMIT 100");
            $stmtPlans->execute([$schoolId]);

            jsonResponse(200, [
                'school' => $school,
                'groups' => $stmtGroups->fetchAll(PDO::FETCH_ASSOC),
                'teachers' => $stmtTeachers->fetchAll(PDO::FETCH_ASSOC),
                'plans' => $stmtPlans->fetchAll(PDO::FETCH_ASSOC),
            ]);
        }

        jsonResponse(200, ['schools' => $rows]);
    }

    if ($method === 'POST') {
        if ($actor['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Yalnızca ADMIN okul oluşturabilir.']);
        }

        $body = requestJson();
        $name = trim((string) ($body['name'] ?? ''));
        $city = trim((string) ($body['city'] ?? ''));
        $country = trim((string) ($body['country'] ?? 'Türkiye'));
        $ecologicalRegion = trim((string) ($body['ecologicalRegion'] ?? ''));
        $latitude = isset($body['latitude']) && is_numeric($body['latitude']) ? (float) $body['latitude'] : null;
        $longitude = isset($body['longitude']) && is_numeric($body['longitude']) ? (float) $body['longitude'] : null;
        $dataStatus = trim((string) ($body['dataStatus'] ?? 'DEMO'));

        if ($name === '' || $city === '' || $ecologicalRegion === '' || $latitude === null || $longitude === null || $latitude < -90 || $latitude > 90 || $longitude < -180 || $longitude > 180) {
            jsonResponse(400, ['error' => 'Okul adı, il, ekolojik bölge ve geçerli koordinatlar zorunludur.']);
        }
        if (!in_array($dataStatus, ['REAL', 'DEMO', 'SYNTHETIC', 'TEST'], true)) {
            jsonResponse(400, ['error' => 'Geçersiz veri statüsü.']);
        }

        $id = bin2hex(random_bytes(16));
        $stmtIns = $db->prepare(
            'INSERT INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
        );
        $stmtIns->execute([$id, $name, $city, $country, $ecologicalRegion, $latitude, $longitude, $dataStatus]);

        writeAudit((string) $actor['id'], 'school', $id, 'created', ['data_status' => $dataStatus]);
        jsonResponse(201, ['id' => $id]);
    }

    if (in_array($method, ['PUT', 'PATCH'], true)) {
        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Okul ID zorunludur.']);
        }
        if (!canManageSchool($actor, $id)) {
            jsonResponse(403, ['error' => 'Başka okul yönetilemez.']);
        }
        if ($actor['role'] === 'SCHOOL_ADMIN' && isset($body['isActive'])) {
            jsonResponse(403, ['error' => 'Okul yöneticisi okul durumunu değiştiremez.']);
        }

        $name = isset($body['name']) ? trim((string) $body['name']) : null;
        $city = isset($body['city']) ? trim((string) $body['city']) : null;
        $country = isset($body['country']) ? trim((string) $body['country']) : null;
        $ecologicalRegion = isset($body['ecologicalRegion']) ? trim((string) $body['ecologicalRegion']) : null;
        $latitude = isset($body['latitude']) && is_numeric($body['latitude']) ? (float) $body['latitude'] : null;
        $longitude = isset($body['longitude']) && is_numeric($body['longitude']) ? (float) $body['longitude'] : null;
        $isActive = isset($body['isActive']) ? (bool) $body['isActive'] : null;

        $stmtUpd = $db->prepare(
            'UPDATE schools SET
                name = COALESCE(?, name),
                city = COALESCE(?, city),
                country = COALESCE(?, country),
                ecological_region = COALESCE(?, ecological_region),
                latitude = COALESCE(?, latitude),
                longitude = COALESCE(?, longitude),
                is_active = COALESCE(?, is_active),
                updated_at = CURRENT_TIMESTAMP
             WHERE id = ?'
        );
        $stmtUpd->execute([
            $name !== '' ? $name : null,
            $city !== '' ? $city : null,
            $country !== '' ? $country : null,
            $ecologicalRegion !== '' ? $ecologicalRegion : null,
            $latitude,
            $longitude,
            $isActive === null ? null : ($isActive ? 1 : 0),
            $id
        ]);

        writeAudit((string) $actor['id'], 'school', $id, $isActive === false ? 'deactivated' : 'updated');
        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, PUT, PATCH');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('ADMIN_SCHOOLS', $e);
}

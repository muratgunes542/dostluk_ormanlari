<?php
declare(strict_types=1);

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Unauthorized']);
}

$db = getDatabaseConnection();
$method = requestMethod();

try {
    if ($method === 'GET') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to read map points']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        if ($id !== '') {
            $stmtRec = $db->prepare('SELECT school_id FROM map_points WHERE id = ? LIMIT 1');
            $stmtRec->execute([$id]);
            $record = $stmtRec->fetch(PDO::FETCH_ASSOC);
            if (!$record) {
                jsonResponse(404, ['error' => 'Map point not found']);
            }

            $schoolId = (string) $record['school_id'];
            if ($user['role'] !== 'ADMIN' && $user['role'] !== 'STUDENT' && !canTeacherAccessSchool($user, $schoolId)) {
                jsonResponse(403, ['error' => 'Unauthorized to read map point']);
            }
            if ($user['role'] === 'STUDENT' && $schoolId !== $user['school_id']) {
                jsonResponse(403, ['error' => 'Unauthorized to read map point']);
            }
        }

        $sql = 'SELECT mp.* FROM map_points mp';
        $params = [];
        $clauses = [];

        if ($user['role'] === 'STUDENT') {
            $clauses[] = 'mp.school_id = ?';
            $params[] = $user['school_id'];
        } elseif ($user['role'] === 'TEACHER') {
            $sql .= ' WHERE EXISTS (
                SELECT 1 FROM project_groups pg
                JOIN teachers t ON pg.teacher_id = t.id
                WHERE pg.school_id = mp.school_id AND t.user_id = ?
            )';
            $params[] = $user['id'];
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Role is not authorized to read map points']);
        }

        $visibility = demoVisibilityClause('mp');
        $sql .= str_contains($sql, 'WHERE') ? " AND {$visibility}" : " WHERE {$visibility}";

        if ($id !== '') {
            $sql .= ' AND mp.id = ?';
            $params[] = $id;
        }

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($rows as &$row) {
            if (isset($row['details']) && is_string($row['details'])) {
                $decoded = json_decode($row['details'], true);
                if (is_array($decoded)) {
                    $row['details'] = $decoded;
                }
            }
        }
        unset($row);

        jsonResponse(200, ['mapPoints' => $rows]);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user) || $user['role'] === 'STUDENT') {
            jsonResponse(403, ['error' => 'Role is not authorized to modify map points']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $schoolId = trim((string) ($body['schoolId'] ?? ''));
        $activityId = trim((string) ($body['activityId'] ?? ''));
        $coreId = trim((string) ($body['coreId'] ?? 'core-001'));
        $title = trim((string) ($body['title'] ?? ''));
        $layerType = trim((string) ($body['layerType'] ?? 'TREE'));
        $latitude = isset($body['latitude']) ? (float) $body['latitude'] : 0.0;
        $longitude = isset($body['longitude']) ? (float) $body['longitude'] : 0.0;
        $details = $body['details'] ?? [];
        $detailsStr = is_array($details) ? json_encode($details, JSON_UNESCAPED_UNICODE) : (string) $details;
        $mpId = $id !== '' ? $id : 'mp-' . time() . '-' . bin2hex(random_bytes(4));
        $verifiedStatus = $user['data_status'] ?? 'REAL';
        $targetSchoolId = $user['role'] === 'ADMIN' ? ($schoolId !== '' ? $schoolId : $user['school_id']) : $user['school_id'];

        if (empty($targetSchoolId)) {
            jsonResponse(403, ['error' => 'School scope is required']);
        }
        if ($schoolId !== '' && $schoolId !== $targetSchoolId) {
            jsonResponse(403, ['error' => 'Cannot create or modify map points outside your school scope']);
        }
        if ($user['role'] === 'TEACHER' && !canTeacherAccessSchool($user, (string) $targetSchoolId)) {
            jsonResponse(403, ['error' => 'Teacher is not authorized for this school']);
        }

        if ($id !== '') {
            $stmtExist = $db->prepare('SELECT id, school_id FROM map_points WHERE id = ? LIMIT 1');
            $stmtExist->execute([$id]);
            $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

            if (!$existing) {
                jsonResponse(404, ['error' => 'Map point not found']);
            }
            if ($user['role'] !== 'ADMIN' && $existing['school_id'] !== $targetSchoolId) {
                jsonResponse(403, ['error' => 'Cannot modify map point outside your school scope']);
            }

            $stmtUpd = $db->prepare(
                'UPDATE map_points SET school_id = ?, activity_id = ?, core_id = ?, title = ?, layer_type = ?, latitude = ?, longitude = ?, details = ?, data_status = ? WHERE id = ?'
            );
            $stmtUpd->execute([$targetSchoolId, $activityId !== '' ? $activityId : null, $coreId, $title, $layerType, $latitude, $longitude, $detailsStr, $verifiedStatus, $id]);
        } else {
            $stmtIns = $db->prepare(
                'INSERT INTO map_points (id, school_id, activity_id, core_id, title, layer_type, latitude, longitude, details, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmtIns->execute([$mpId, $targetSchoolId, $activityId !== '' ? $activityId : null, $coreId, $title, $layerType, $latitude, $longitude, $detailsStr, $verifiedStatus]);
        }

        jsonResponse(201, ['success' => true, 'id' => $mpId, 'data_status' => $verifiedStatus]);
    }

    if ($method === 'DELETE') {
        if (isUnprivilegedRole($user) || $user['role'] === 'STUDENT') {
            jsonResponse(403, ['error' => 'Role is not authorized to delete map points']);
        }
        $id = trim((string) ($_GET['id'] ?? ($_POST['id'] ?? '')));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Map point ID required']);
        }

        $stmtRec = $db->prepare('SELECT school_id FROM map_points WHERE id = ? LIMIT 1');
        $stmtRec->execute([$id]);
        $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            jsonResponse(404, ['error' => 'Map point not found']);
        }
        if ($user['role'] !== 'ADMIN' && !canTeacherAccessSchool($user, (string) $record['school_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to delete map point']);
        }

        $stmtDel = $db->prepare('DELETE FROM map_points WHERE id = ?');
        $stmtDel->execute([$id]);

        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, DELETE');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('MAP_POINTS', $e);
}

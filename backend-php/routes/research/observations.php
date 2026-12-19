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
            jsonResponse(403, ['error' => 'Role is not authorized to read observations']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        if ($id !== '') {
            $stmtRec = $db->prepare('SELECT student_id FROM observations WHERE id = ? LIMIT 1');
            $stmtRec->execute([$id]);
            $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

            if (!$record) {
                jsonResponse(404, ['error' => 'Observation not found']);
            }
            if (!canReadStudentData($user, (string) $record['student_id'])) {
                jsonResponse(403, ['error' => 'Unauthorized to read observation']);
            }
        }

        $sql = 'SELECT o.* FROM observations o JOIN students s ON o.student_id = s.id JOIN project_groups pg ON s.group_id = pg.id';
        $params = [];
        $clauses = [demoVisibilityClause('o')];

        if ($user['role'] === 'STUDENT') {
            $studentId = getOwnStudentId($user);
            if ($studentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
            $clauses[] = 'o.student_id = ?';
            $params[] = $studentId;
        } elseif ($user['role'] === 'TEACHER') {
            $teacherId = getTeacherId($user);
            $clauses[] = 'pg.school_id = ? AND pg.teacher_id = ?';
            $params[] = $user['school_id'];
            $params[] = $teacherId;
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Role is not authorized to read observations']);
        }

        if ($id !== '') {
            $clauses[] = 'o.id = ?';
            $params[] = $id;
        }

        $sql .= ' WHERE ' . implode(' AND ', $clauses);

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $observations = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['observations' => $observations]);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to modify research data']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $studentId = trim((string) ($body['studentId'] ?? ''));
        $activityId = trim((string) ($body['activityId'] ?? ''));
        $coreId = trim((string) ($body['coreId'] ?? ''));
        $observationText = trim((string) ($body['observationText'] ?? ''));
        $latitude = isset($body['latitude']) && is_numeric($body['latitude']) ? (float) $body['latitude'] : null;
        $longitude = isset($body['longitude']) && is_numeric($body['longitude']) ? (float) $body['longitude'] : null;
        $obsId = $id !== '' ? $id : 'obs-' . time() . '-' . bin2hex(random_bytes(4));
        $verifiedStatus = $user['data_status'] ?? 'REAL';

        if ($activityId === '' || $coreId === '' || $observationText === '') {
            jsonResponse(400, ['error' => 'Activity, learning area, and observation text are required.']);
        }

        $targetStudentId = null;
        if ($user['role'] === 'STUDENT') {
            $targetStudentId = getOwnStudentId($user);
            if ($targetStudentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
        } elseif ($user['role'] === 'TEACHER') {
            if ($studentId === '' || !canReadStudentData($user, $studentId)) {
                jsonResponse(403, ['error' => 'Teacher unauthorized to add observation for student outside their school scope']);
            }
            $targetStudentId = $studentId;
        } elseif ($user['role'] === 'ADMIN') {
            if ($studentId === '') {
                jsonResponse(400, ['error' => 'Student ID required']);
            }
            $targetStudentId = $studentId;
        } else {
            jsonResponse(403, ['error' => 'Role is not authorized to create observations']);
        }

        if ($id !== '') {
            $stmtExist = $db->prepare('SELECT student_id FROM observations WHERE id = ? LIMIT 1');
            $stmtExist->execute([$id]);
            $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

            if (!$existing) {
                jsonResponse(404, ['error' => 'Observation not found']);
            }
            if (!canReadStudentData($user, (string) $existing['student_id']) || $targetStudentId !== (string) $existing['student_id']) {
                jsonResponse(403, ['error' => 'Unauthorized to modify this observation']);
            }

            $stmtUpd = $db->prepare(
                'UPDATE observations SET student_id = ?, activity_id = ?, core_id = ?, observation_text = ?, latitude = ?, longitude = ?, data_status = ? WHERE id = ?'
            );
            $stmtUpd->execute([$targetStudentId, $activityId, $coreId, $observationText, $latitude, $longitude, $verifiedStatus, $id]);
        } else {
            $stmtIns = $db->prepare(
                'INSERT INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmtIns->execute([$obsId, $targetStudentId, $activityId, $coreId, $observationText, $latitude, $longitude, $verifiedStatus]);
        }

        jsonResponse(201, ['success' => true, 'id' => $obsId, 'data_status' => $verifiedStatus]);
    }

    if ($method === 'DELETE') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to delete observations']);
        }
        $id = trim((string) ($_GET['id'] ?? ($_POST['id'] ?? '')));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Observation ID required']);
        }

        $stmtRec = $db->prepare('SELECT student_id FROM observations WHERE id = ? LIMIT 1');
        $stmtRec->execute([$id]);
        $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            jsonResponse(404, ['error' => 'Observation not found']);
        }
        if (!canReadStudentData($user, (string) $record['student_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to delete observation']);
        }

        $stmtDel = $db->prepare('DELETE FROM observations WHERE id = ?');
        $stmtDel->execute([$id]);

        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, DELETE');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('OBSERVATIONS', $e);
}

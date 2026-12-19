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
            jsonResponse(403, ['error' => 'Role is not authorized to read research data']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        if ($id !== '') {
            $stmtRec = $db->prepare(
                'SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ? LIMIT 1'
            );
            $stmtRec->execute([$id]);
            $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

            if (!$record) {
                jsonResponse(404, ['error' => 'Measurement not found']);
            }
            if (!canReadStudentData($user, (string) $record['student_id'])) {
                jsonResponse(403, ['error' => 'Unauthorized to read measurement']);
            }
        }

        $sql = 'SELECT m.* FROM measurements m JOIN observations o ON m.observation_id = o.id';
        $params = [];
        $clauses = [demoVisibilityClause('m')];

        if ($user['role'] === 'STUDENT') {
            $studentId = getOwnStudentId($user);
            if ($studentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
            $clauses[] = 'o.student_id = ?';
            $params[] = $studentId;
        } elseif ($user['role'] === 'TEACHER') {
            $teacherId = getTeacherId($user);
            $clauses[] = 'EXISTS (
                SELECT 1 FROM students s
                JOIN project_groups pg ON s.group_id = pg.id
                WHERE s.id = o.student_id AND pg.school_id = ? AND pg.teacher_id = ?
            )';
            $params[] = $user['school_id'];
            $params[] = $teacherId;
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Role is not authorized to read measurements']);
        }

        if ($id !== '') {
            $clauses[] = 'm.id = ?';
            $params[] = $id;
        }

        $sql .= ' WHERE ' . implode(' AND ', $clauses);

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $measurements = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['measurements' => $measurements]);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to modify research data']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $observationId = trim((string) ($body['observationId'] ?? ''));
        $variableName = trim((string) ($body['variableName'] ?? ''));
        $value = isset($body['value']) && is_numeric($body['value']) ? (float) $body['value'] : null;
        $unit = trim((string) ($body['unit'] ?? ''));
        $methodField = trim((string) ($body['method'] ?? ''));
        $mId = $id !== '' ? $id : 'm-' . time() . '-' . bin2hex(random_bytes(4));
        $verifiedStatus = $user['data_status'] ?? 'REAL';

        if ($observationId === '' || $variableName === '' || $value === null || $unit === '' || $methodField === '') {
            jsonResponse(400, ['error' => 'Measurement variable, finite value, unit, and method are required.']);
        }

        $stmtObs = $db->prepare('SELECT id, student_id FROM observations WHERE id = ? LIMIT 1');
        $stmtObs->execute([$observationId]);
        $observation = $stmtObs->fetch(PDO::FETCH_ASSOC);

        if (!$observation) {
            jsonResponse(404, ['error' => 'Observation not found']);
        }
        if (!canReadStudentData($user, (string) $observation['student_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to modify measurement for this observation']);
        }

        if ($id !== '') {
            $stmtExist = $db->prepare(
                'SELECT m.id, o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ? LIMIT 1'
            );
            $stmtExist->execute([$id]);
            $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

            if (!$existing) {
                jsonResponse(404, ['error' => 'Measurement not found']);
            }
            if (!canReadStudentData($user, (string) $existing['student_id'])) {
                jsonResponse(403, ['error' => 'Unauthorized to modify existing measurement']);
            }

            $stmtUpd = $db->prepare(
                'UPDATE measurements SET observation_id = ?, variable_name = ?, value = ?, unit = ?, method = ?, data_status = ? WHERE id = ?'
            );
            $stmtUpd->execute([$observationId, $variableName, $value, $unit, $methodField, $verifiedStatus, $id]);
        } else {
            $stmtIns = $db->prepare(
                'INSERT INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $stmtIns->execute([$mId, $observationId, $variableName, $value, $unit, $methodField, $verifiedStatus]);
        }

        jsonResponse(201, ['success' => true, 'id' => $mId, 'data_status' => $verifiedStatus]);
    }

    if ($method === 'DELETE') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to modify research data']);
        }

        $id = trim((string) ($_GET['id'] ?? ($_POST['id'] ?? '')));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Measurement ID required']);
        }

        $stmtRec = $db->prepare(
            'SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ? LIMIT 1'
        );
        $stmtRec->execute([$id]);
        $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            jsonResponse(404, ['error' => 'Measurement not found']);
        }
        if (!canReadStudentData($user, (string) $record['student_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to delete measurement']);
        }

        $stmtDel = $db->prepare('DELETE FROM measurements WHERE id = ?');
        $stmtDel->execute([$id]);

        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, DELETE');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('MEASUREMENTS', $e);
}

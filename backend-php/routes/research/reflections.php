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
            jsonResponse(403, ['error' => 'Role is not authorized to read reflections']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        if ($id !== '') {
            $stmtCheck = $db->prepare('SELECT student_id FROM reflections WHERE id = ? LIMIT 1');
            $stmtCheck->execute([$id]);
            $record = $stmtCheck->fetch(PDO::FETCH_ASSOC);

            if (!$record) {
                jsonResponse(404, ['error' => 'Reflection not found']);
            }
            if (!canReadStudentData($user, (string) $record['student_id'])) {
                jsonResponse(403, ['error' => 'Unauthorized to read reflection']);
            }
        }

        $sql = 'SELECT r.* FROM reflections r JOIN students s ON r.student_id = s.id JOIN project_groups pg ON s.group_id = pg.id';
        $params = [];
        $clauses = [demoVisibilityClause('r')];

        if ($user['role'] === 'STUDENT') {
            $studentId = getOwnStudentId($user);
            if ($studentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
            $clauses[] = 'r.student_id = ?';
            $params[] = $studentId;
        } elseif ($user['role'] === 'TEACHER') {
            $teacherId = getTeacherId($user);
            $clauses[] = 'pg.school_id = ? AND pg.teacher_id = ?';
            $params[] = $user['school_id'];
            $params[] = $teacherId;
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Role is not authorized to read reflections']);
        }

        if ($id !== '') {
            $clauses[] = 'r.id = ?';
            $params[] = $id;
        }

        $sql .= ' WHERE ' . implode(' AND ', $clauses);

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $reflections = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['reflections' => $reflections]);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to modify research data']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $studentId = trim((string) ($body['studentId'] ?? ''));
        $activityId = trim((string) ($body['activityId'] ?? ''));
        $learned = trim((string) ($body['learned'] ?? ''));
        $uncertain = trim((string) ($body['uncertain'] ?? ''));
        $newQuestion = trim((string) ($body['newQuestion'] ?? ''));
        $refId = $id !== '' ? $id : 'ref-' . time() . '-' . bin2hex(random_bytes(4));
        $verifiedStatus = $user['data_status'] ?? 'REAL';

        if ($activityId === '' || $learned === '' || $uncertain === '') {
            jsonResponse(400, ['error' => 'Activity and both reflection responses are required.']);
        }

        $targetStudentId = null;
        if ($user['role'] === 'STUDENT') {
            $targetStudentId = getOwnStudentId($user);
            if ($targetStudentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
        } elseif ($user['role'] === 'TEACHER') {
            if ($studentId === '' || !canReadStudentData($user, $studentId)) {
                jsonResponse(403, ['error' => 'Teacher unauthorized to add reflection for student outside their school scope']);
            }
            $targetStudentId = $studentId;
        } elseif ($user['role'] === 'ADMIN') {
            if ($studentId === '') {
                jsonResponse(400, ['error' => 'Student ID required']);
            }
            $targetStudentId = $studentId;
        } else {
            jsonResponse(403, ['error' => 'Role is not authorized to create reflections']);
        }

        if ($id !== '') {
            $stmtExist = $db->prepare('SELECT student_id FROM reflections WHERE id = ? LIMIT 1');
            $stmtExist->execute([$id]);
            $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

            if (!$existing) {
                jsonResponse(404, ['error' => 'Reflection not found']);
            }
            if (!canReadStudentData($user, (string) $existing['student_id']) || $targetStudentId !== (string) $existing['student_id']) {
                jsonResponse(403, ['error' => 'Unauthorized to modify this reflection']);
            }

            $stmtUpd = $db->prepare(
                'UPDATE reflections SET student_id = ?, activity_id = ?, learned = ?, uncertain = ?, new_question = ?, data_status = ? WHERE id = ?'
            );
            $stmtUpd->execute([$targetStudentId, $activityId, $learned, $uncertain, $newQuestion !== '' ? $newQuestion : null, $verifiedStatus, $id]);
        } else {
            $stmtIns = $db->prepare(
                'INSERT INTO reflections (id, student_id, activity_id, learned, uncertain, new_question, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $stmtIns->execute([$refId, $targetStudentId, $activityId, $learned, $uncertain, $newQuestion !== '' ? $newQuestion : null, $verifiedStatus]);
        }

        jsonResponse(201, ['success' => true, 'id' => $refId, 'data_status' => $verifiedStatus]);
    }

    if ($method === 'DELETE') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to delete reflections']);
        }

        $id = trim((string) ($_GET['id'] ?? ($_POST['id'] ?? '')));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Reflection ID required']);
        }

        $stmtRec = $db->prepare('SELECT student_id FROM reflections WHERE id = ? LIMIT 1');
        $stmtRec->execute([$id]);
        $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            jsonResponse(404, ['error' => 'Reflection not found']);
        }
        if (!canReadStudentData($user, (string) $record['student_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to delete reflection']);
        }

        $stmtDel = $db->prepare('DELETE FROM reflections WHERE id = ?');
        $stmtDel->execute([$id]);

        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, DELETE');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('REFLECTIONS', $e);
}

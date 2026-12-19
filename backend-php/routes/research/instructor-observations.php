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
            jsonResponse(403, ['error' => 'Role is not authorized to read instructor observations']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        if ($id !== '') {
            $stmtRec = $db->prepare('SELECT student_id FROM instructor_observations WHERE id = ? LIMIT 1');
            $stmtRec->execute([$id]);
            $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

            if (!$record) {
                jsonResponse(404, ['error' => 'Instructor observation not found']);
            }
            if (!canReadStudentData($user, (string) $record['student_id'])) {
                jsonResponse(403, ['error' => 'Unauthorized to read instructor observation']);
            }
        }

        $sql = 'SELECT io.* FROM instructor_observations io JOIN students s ON io.student_id = s.id JOIN project_groups pg ON s.group_id = pg.id';
        $params = [];
        $clauses = [demoVisibilityClause('io')];

        if ($user['role'] === 'TEACHER') {
            $teacherId = getTeacherId($user);
            $clauses[] = 'pg.school_id = ? AND pg.teacher_id = ?';
            $params[] = $user['school_id'];
            $params[] = $teacherId;
        } elseif ($user['role'] === 'STUDENT') {
            $studentId = getOwnStudentId($user);
            if ($studentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
            $clauses[] = 'io.student_id = ?';
            $params[] = $studentId;
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Role is not authorized to read instructor observations']);
        }

        if ($id !== '') {
            $clauses[] = 'io.id = ?';
            $params[] = $id;
        }

        $sql .= ' WHERE ' . implode(' AND ', $clauses);

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $instructorObservations = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['instructorObservations' => $instructorObservations]);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user) || $user['role'] === 'STUDENT') {
            jsonResponse(403, ['error' => 'Unauthorized to add instructor observations']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $studentId = trim((string) ($body['studentId'] ?? ''));
        $activityId = trim((string) ($body['activityId'] ?? ''));
        $dayNumber = (int) ($body['dayNumber'] ?? 1);
        $participationScore = (int) ($body['participationScore'] ?? 1);
        $observationNotes = trim((string) ($body['observationNotes'] ?? ''));
        $pedagogicalFlags = $body['pedagogicalFlags'] ?? [];
        $flagsStr = is_array($pedagogicalFlags) ? implode('; ', $pedagogicalFlags) : (string) $pedagogicalFlags;
        $ioId = $id !== '' ? $id : 'io-' . time() . '-' . bin2hex(random_bytes(4));
        $verifiedStatus = $user['data_status'] ?? 'REAL';

        if ($studentId === '' || $activityId === '' || $observationNotes === '' || $dayNumber < 1 || $participationScore < 1 || $participationScore > 4) {
            jsonResponse(400, ['error' => 'Activity, valid student ID, day number, and participation score (1-4) are required.']);
        }

        if (!canReadStudentData($user, $studentId)) {
            jsonResponse(403, ['error' => 'Teacher unauthorized to add observation for student outside their assigned group']);
        }

        if ($id !== '') {
            $stmtExist = $db->prepare('SELECT student_id FROM instructor_observations WHERE id = ? LIMIT 1');
            $stmtExist->execute([$id]);
            $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

            if (!$existing) {
                jsonResponse(404, ['error' => 'Instructor observation not found']);
            }
            if (!canReadStudentData($user, (string) $existing['student_id']) || $studentId !== (string) $existing['student_id']) {
                jsonResponse(403, ['error' => 'Unauthorized to modify this instructor observation']);
            }

            $stmtUpd = $db->prepare(
                'UPDATE instructor_observations SET student_id = ?, teacher_id = ?, activity_id = ?, day_number = ?, participation_score = ?, observation_notes = ?, pedagogical_flags = ?, data_status = ? WHERE id = ?'
            );
            $stmtUpd->execute([$studentId, $user['id'], $activityId, $dayNumber, $participationScore, $observationNotes, $flagsStr, $verifiedStatus, $id]);
        } else {
            $stmtIns = $db->prepare(
                'INSERT INTO instructor_observations (id, student_id, teacher_id, activity_id, day_number, participation_score, observation_notes, pedagogical_flags, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmtIns->execute([$ioId, $studentId, $user['id'], $activityId, $dayNumber, $participationScore, $observationNotes, $flagsStr, $verifiedStatus]);
        }

        jsonResponse(201, ['success' => true, 'id' => $ioId, 'data_status' => $verifiedStatus]);
    }

    if ($method === 'DELETE') {
        if (isUnprivilegedRole($user) || $user['role'] === 'STUDENT') {
            jsonResponse(403, ['error' => 'Role is not authorized to delete instructor observations']);
        }

        $id = trim((string) ($_GET['id'] ?? ($_POST['id'] ?? '')));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Instructor observation ID required']);
        }

        $stmtRec = $db->prepare('SELECT student_id FROM instructor_observations WHERE id = ? LIMIT 1');
        $stmtRec->execute([$id]);
        $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            jsonResponse(404, ['error' => 'Instructor observation not found']);
        }
        if (!canReadStudentData($user, (string) $record['student_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to delete instructor observation']);
        }

        $stmtDel = $db->prepare('DELETE FROM instructor_observations WHERE id = ?');
        $stmtDel->execute([$id]);

        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, DELETE');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('INSTRUCTOR_OBSERVATIONS', $e);
}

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
            jsonResponse(403, ['error' => 'Role is not authorized to read questions']);
        }

        $id = trim((string) ($_GET['id'] ?? ''));
        if ($id !== '') {
            $stmtCheck = $db->prepare('SELECT student_id FROM questions WHERE id = ? LIMIT 1');
            $stmtCheck->execute([$id]);
            $record = $stmtCheck->fetch(PDO::FETCH_ASSOC);

            if (!$record) {
                jsonResponse(404, ['error' => 'Question not found']);
            }
            if (!canReadStudentData($user, (string) $record['student_id'])) {
                jsonResponse(403, ['error' => 'Unauthorized to read question']);
            }
        }

        $sql = 'SELECT q.* FROM questions q JOIN students s ON q.student_id = s.id JOIN project_groups pg ON s.group_id = pg.id';
        $params = [];
        $clauses = [demoVisibilityClause('q')];

        if ($user['role'] === 'STUDENT') {
            $studentId = getOwnStudentId($user);
            if ($studentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
            $clauses[] = 'q.student_id = ?';
            $params[] = $studentId;
        } elseif ($user['role'] === 'TEACHER') {
            $teacherId = getTeacherId($user);
            $clauses[] = 'pg.school_id = ? AND pg.teacher_id = ?';
            $params[] = $user['school_id'];
            $params[] = $teacherId;
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Role is not authorized to read questions']);
        }

        if ($id !== '') {
            $clauses[] = 'q.id = ?';
            $params[] = $id;
        }

        $sql .= ' WHERE ' . implode(' AND ', $clauses);

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $questions = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['questions' => $questions]);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user)) {
            jsonResponse(403, ['error' => 'Role is not authorized to modify research data']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $studentId = trim((string) ($body['studentId'] ?? ''));
        $activityId = trim((string) ($body['activityId'] ?? ''));
        $coreId = trim((string) ($body['coreId'] ?? 'core-001'));
        $questionText = trim((string) ($body['questionText'] ?? ''));
        $dayNumber = (int) ($body['dayNumber'] ?? 1);
        $qId = $id !== '' ? $id : 'q-' . time() . '-' . bin2hex(random_bytes(4));
        $verifiedStatus = $user['data_status'] ?? 'REAL';

        $targetStudentId = null;
        if ($user['role'] === 'STUDENT') {
            $targetStudentId = getOwnStudentId($user);
            if ($targetStudentId === null) {
                jsonResponse(403, ['error' => 'Student record not found']);
            }
        } elseif ($user['role'] === 'TEACHER') {
            if ($studentId === '' || !canReadStudentData($user, $studentId)) {
                jsonResponse(403, ['error' => 'Teacher unauthorized to add data for student outside their school scope']);
            }
            $targetStudentId = $studentId;
        } elseif ($user['role'] === 'ADMIN') {
            if ($studentId === '') {
                jsonResponse(400, ['error' => 'Student ID required']);
            }
            $targetStudentId = $studentId;
        } else {
            jsonResponse(403, ['error' => 'Role is not authorized to create questions']);
        }

        if ($id !== '') {
            $stmtExist = $db->prepare('SELECT student_id FROM questions WHERE id = ? LIMIT 1');
            $stmtExist->execute([$id]);
            $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

            if (!$existing) {
                jsonResponse(404, ['error' => 'Question not found']);
            }
            if (!canReadStudentData($user, (string) $existing['student_id']) || $targetStudentId !== (string) $existing['student_id']) {
                jsonResponse(403, ['error' => 'Unauthorized to modify this question']);
            }

            $stmtUpdate = $db->prepare(
                'UPDATE questions SET student_id = ?, activity_id = ?, core_id = ?, question_text = ?, day_number = ?, data_status = ? WHERE id = ?'
            );
            $stmtUpdate->execute([$targetStudentId, $activityId !== '' ? $activityId : null, $coreId, $questionText, $dayNumber, $verifiedStatus, $id]);
        } else {
            $stmtInsert = $db->prepare(
                'INSERT INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $stmtInsert->execute([$qId, $targetStudentId, $activityId !== '' ? $activityId : null, $coreId, $questionText, $dayNumber, $verifiedStatus]);
        }

        jsonResponse(201, ['success' => true, 'id' => $qId, 'data_status' => $verifiedStatus]);
    }

    if ($method === 'PUT') {
        if (!in_array($user['role'], ['ADMIN', 'TEACHER'], true)) {
            jsonResponse(403, ['error' => 'Only a teacher can review a question']);
        }

        $body = requestJson();
        $id = trim((string) ($body['id'] ?? ''));
        $score = (int) ($body['score'] ?? 0);
        $feedback = trim((string) ($body['feedback'] ?? ''));
        $status = trim((string) ($body['status'] ?? ''));
        $transferred = !empty($body['transferredToNextResearch']) ? 1 : 0;

        if ($id === '' || !in_array($status, ['APPROVED', 'REJECTED', 'NEEDS_REVISION', 'TRANSFERRED'], true)) {
            jsonResponse(400, ['error' => 'Question ID and a valid review status are required']);
        }
        if ($score < 1 || $score > 4) {
            jsonResponse(400, ['error' => 'Score must be an integer from 1 to 4']);
        }

        $stmtQ = $db->prepare('SELECT student_id FROM questions WHERE id = ? LIMIT 1');
        $stmtQ->execute([$id]);
        $question = $stmtQ->fetch(PDO::FETCH_ASSOC);

        if (!$question) {
            jsonResponse(404, ['error' => 'Question not found']);
        }
        if (!canReadStudentData($user, (string) $question['student_id'])) {
            jsonResponse(403, ['error' => 'Question is outside your assigned groups']);
        }

        $stmtUpd = $db->prepare(
            'UPDATE questions SET teacher_score = ?, teacher_feedback = ?, status = ?, transferred_to_next_research = ? WHERE id = ?'
        );
        $stmtUpd->execute([$score, $feedback !== '' ? $feedback : null, $status, $transferred, $id]);

        jsonResponse(200, ['success' => true]);
    }

    if ($method === 'DELETE') {
        if (isUnprivilegedRole($user) || $user['role'] === 'DEMO_VIEWER') {
            jsonResponse(403, ['error' => 'Role is not authorized to delete questions']);
        }

        $id = trim((string) ($_GET['id'] ?? ($_POST['id'] ?? '')));
        if ($id === '') {
            jsonResponse(400, ['error' => 'Question ID required']);
        }

        $stmtRec = $db->prepare('SELECT student_id FROM questions WHERE id = ? LIMIT 1');
        $stmtRec->execute([$id]);
        $record = $stmtRec->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            jsonResponse(404, ['error' => 'Question not found']);
        }
        if (!canReadStudentData($user, (string) $record['student_id'])) {
            jsonResponse(403, ['error' => 'Unauthorized to delete question']);
        }

        $stmtDel = $db->prepare('DELETE FROM questions WHERE id = ?');
        $stmtDel->execute([$id]);

        jsonResponse(200, ['success' => true]);
    }

    header('Allow: GET, POST, PUT, DELETE');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('QUESTIONS', $e);
}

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
        $visible = demoVisibilityClause('p');
        if ($user['role'] === 'STUDENT') {
            $studentId = getOwnStudentId($user);
            if ($studentId === null) jsonResponse(403, ['error' => 'Katılımcı kaydı bulunamadı.']);
            $stmt = $db->prepare("SELECT p.* FROM predictions p WHERE p.student_id = ? AND {$visible}");
            $stmt->execute([$studentId]);
            jsonResponse(200, ['predictions' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        }
        if ($user['role'] === 'TEACHER') {
            $stmt = $db->prepare("SELECT p.* FROM predictions p JOIN students s ON s.id = p.student_id JOIN project_groups g ON g.id = s.group_id JOIN teachers t ON t.id = g.teacher_id WHERE t.user_id = ? AND {$visible}");
            $stmt->execute([$user['id']]);
            jsonResponse(200, ['predictions' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        }
        if ($user['role'] === 'ADMIN') {
            $stmt = $db->query("SELECT p.* FROM predictions p WHERE {$visible}");
            jsonResponse(200, ['predictions' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        }
        if ($user['role'] === 'DEMO_VIEWER') {
            $stmt = $db->query("SELECT p.* FROM predictions p WHERE p.data_status = 'DEMO' AND {$visible}");
            jsonResponse(200, ['predictions' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        }
        jsonResponse(403, ['error' => 'Tahmin verisi erişiminiz yok.']);
    }

    if ($method === 'POST') {
        if (isUnprivilegedRole($user)) jsonResponse(403, ['error' => 'Yazma yetkisi yok.']);
        $body = requestJson();
        $activityId = trim((string) ($body['activityId'] ?? ''));
        $predictionText = trim((string) ($body['predictionText'] ?? ''));
        $studentId = trim((string) ($body['studentId'] ?? ''));

        if ($activityId === '' || strlen($predictionText) < 3) {
            jsonResponse(400, ['error' => 'Etkinlik ve tahmin metni gerekli.']);
        }

        $targetStudentId = null;
        if ($user['role'] === 'STUDENT') {
            $targetStudentId = getOwnStudentId($user);
        } elseif ($user['role'] === 'TEACHER') {
            if ($studentId === '' || !canReadStudentData($user, $studentId)) jsonResponse(403, ['error' => 'Katılımcı kapsam dışı.']);
            $targetStudentId = $studentId;
        } elseif ($user['role'] === 'ADMIN') {
            $targetStudentId = $studentId !== '' ? $studentId : null;
        }

        if ($targetStudentId === null) jsonResponse(400, ['error' => 'Katılımcı belirtilmelidir.']);

        $stmtAct = $db->prepare('SELECT id FROM activities WHERE id = ? AND active = 1 LIMIT 1');
        $stmtAct->execute([$activityId]);
        if (!$stmtAct->fetch(PDO::FETCH_ASSOC)) jsonResponse(400, ['error' => 'Etkinlik bulunamadı veya pasif.']);

        $id = bin2hex(random_bytes(16));
        $verifiedStatus = $user['data_status'] ?? 'REAL';

        $stmtIns = $db->prepare('INSERT INTO predictions (id, student_id, activity_id, prediction_text, data_status) VALUES (?, ?, ?, ?, ?)');
        $stmtIns->execute([$id, $targetStudentId, $activityId, $predictionText, $verifiedStatus]);

        jsonResponse(201, ['success' => true, 'id' => $id]);
    }

    header('Allow: GET, POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('PREDICTIONS', $e);
}

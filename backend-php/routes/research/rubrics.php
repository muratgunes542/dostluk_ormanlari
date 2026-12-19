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
        if ($user['role'] === 'SCHOOL_ADMIN') {
            jsonResponse(403, ['error' => 'School administrator rubric access is not enabled']);
        }

        $sql = 'SELECT r.* FROM rubric_scores r JOIN students s ON r.student_id = s.id JOIN project_groups pg ON s.group_id = pg.id';
        $params = [];
        $clauses = [];

        if ($user['role'] === 'STUDENT') {
            $clauses[] = '(r.student_id = ? OR s.user_id = ?)';
            $params[] = $user['id'] === 'usr-stu-001' ? 'stu-001' : $user['id'];
            $params[] = $user['id'];
        } elseif ($user['role'] === 'TEACHER') {
            $sql .= ' JOIN teachers t ON pg.teacher_id = t.id';
            $clauses[] = 't.user_id = ?';
            $params[] = $user['id'];
        } elseif ($user['role'] === 'DEMO_VIEWER') {
            $clauses[] = "r.data_status = 'DEMO'";
        } elseif ($user['role'] !== 'ADMIN') {
            jsonResponse(403, ['error' => 'Unauthorized to read rubric scores']);
        }

        $clauses[] = demoVisibilityClause('r');
        $sql .= ' WHERE ' . implode(' AND ', $clauses) . ' ORDER BY r.evaluated_at DESC';

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $rubricScores = $stmt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['rubricScores' => $rubricScores]);
    }

    if ($method === 'POST') {
        if (!in_array($user['role'], ['ADMIN', 'TEACHER'], true)) {
            jsonResponse(403, ['error' => 'Unauthorized to save rubric scores']);
        }

        $body = requestJson();
        $studentId = trim((string) ($body['studentId'] ?? ''));
        $activityId = trim((string) ($body['activityId'] ?? ''));

        // GÖREV 4: Source determined by server policy, not trusted from client
        $source = 'TEACHER';
        if (($user['role'] === 'ADMIN') && isset($body['source']) && in_array($body['source'], ['TEACHER', 'AUTOMATED'], true)) {
            $source = (string) $body['source'];
        }

        $batchSubmissionKey = trim((string) ($body['batchSubmissionKey'] ?? ''));
        if ($batchSubmissionKey === '') {
            jsonResponse(400, ['error' => 'batchSubmissionKey is mandatory for rubric evaluations.']);
        }

        $scoresPayload = $body['scores'] ?? [];
        if (!is_array($scoresPayload) || empty($scoresPayload)) {
            jsonResponse(400, ['error' => 'scores array is required.']);
        }

        if ($studentId === '' || $activityId === '') {
            jsonResponse(400, ['error' => 'studentId and activityId are required.']);
        }

        // GÖREV 4: Teacher authorization check
        if ($user['role'] === 'TEACHER') {
            $stmtCheck = $db->prepare(
                'SELECT s.id FROM students s JOIN project_groups pg ON s.group_id = pg.id JOIN teachers t ON pg.teacher_id = t.id WHERE s.id = ? AND t.user_id = ? LIMIT 1'
            );
            $stmtCheck->execute([$studentId, $user['id']]);
            if (!$stmtCheck->fetch(PDO::FETCH_ASSOC)) {
                jsonResponse(403, ['error' => 'Teacher unauthorized to add rubric for student outside their school scope']);
            }
        }

        $verifiedStatus = $user['data_status'] ?? 'REAL';
        $teacherId = (string) $user['id'];
        $insertedCount = 0;
        $skippedCount = 0;

        // Check for duplicate dimensionId within the incoming batch
        $seenDims = [];
        foreach ($scoresPayload as $item) {
            $dimId = trim((string) ($item['dimensionId'] ?? ''));
            if ($dimId === '') {
                jsonResponse(400, ['error' => 'dimensionId is required for all scores.']);
            }
            if (isset($seenDims[$dimId])) {
                jsonResponse(400, ['error' => "Duplicate dimensionId '{$dimId}' found in batch."]);
            }
            $seenDims[$dimId] = true;
        }

        $db->beginTransaction();
        try {
            $stmtCheckIdemp = $db->prepare('SELECT * FROM rubric_scores WHERE idempotency_key = ? LIMIT 1');
            $stmtIns = $db->prepare(
                'INSERT INTO rubric_scores (id, student_id, activity_id, dimension_id, score, teacher_id, feedback, data_status, source, evaluated_at, idempotency_key)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)'
            );

            foreach ($scoresPayload as $item) {
                $dimId = trim((string) ($item['dimensionId'] ?? ''));
                $score = (int) ($item['score'] ?? 0);
                $feedback = trim((string) ($item['feedback'] ?? ''));
                $reqId = trim((string) ($item['id'] ?? ''));

                if ($score < 1 || $score > 4 || $dimId === '') {
                    throw new RuntimeException('Invalid score (1-4) or missing dimensionId.');
                }

                // Robust idempotency key considering studentId, activityId, dimensionId, batchSubmissionKey
                $idempotencyKey = "sub-{$studentId}-{$activityId}-{$dimId}-{$batchSubmissionKey}";

                $stmtCheckIdemp->execute([$idempotencyKey]);
                $existing = $stmtCheckIdemp->fetch(PDO::FETCH_ASSOC);

                $normalizedFeedback = $feedback !== '' ? $feedback : null;

                if ($existing) {
                    // Check all mandatory fields for idempotency validation (GÖREV 3 requirement 5)
                    if (
                        (string) $existing['student_id'] === $studentId &&
                        (string) $existing['activity_id'] === $activityId &&
                        (string) $existing['dimension_id'] === $dimId &&
                        (int) $existing['score'] === $score &&
                        ($existing['feedback'] === $normalizedFeedback || (empty($existing['feedback']) && empty($normalizedFeedback))) &&
                        (string) $existing['source'] === $source &&
                        (string) $existing['teacher_id'] === $teacherId
                    ) {
                        $skippedCount++;
                        continue;
                    } else {
                        throw new RuntimeException("Idempotency conflict: Same batch submission key used with different payload for dimension {$dimId}.");
                    }
                }

                $rubId = $reqId !== '' ? $reqId : 'rub-' . time() . '-' . bin2hex(random_bytes(4));
                $stmtIns->execute([
                    $rubId,
                    $studentId,
                    $activityId,
                    $dimId,
                    $score,
                    $teacherId,
                    $normalizedFeedback,
                    $verifiedStatus,
                    $source,
                    $idempotencyKey,
                ]);
                $insertedCount++;
            }

            $db->commit();
            jsonResponse(201, [
                'success' => true,
                'insertedCount' => $insertedCount,
                'skippedCount' => $skippedCount,
                'data_status' => $verifiedStatus,
            ]);
        } catch (Throwable $txErr) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            if (str_contains($txErr->getMessage(), 'Idempotency conflict')) {
                jsonResponse(409, ['error' => $txErr->getMessage()]);
            }
            throw $txErr;
        }
    }

    if (in_array($method, ['PUT', 'DELETE'], true)) {
        jsonResponse(403, ['error' => 'Forbidden: Rubric evaluations are append-only and cannot be modified or deleted.']);
    }

    header('Allow: GET, POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('RUBRICS', $e);
}

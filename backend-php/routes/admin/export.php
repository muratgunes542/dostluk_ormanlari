<?php
declare(strict_types=1);

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Unauthorized: Valid session required for data export']);
}
if ($user['role'] !== 'ADMIN') {
    jsonResponse(403, ['error' => 'Forbidden: Admin access required for data export']);
}
if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

$db = getDatabaseConnection();

function sanitizeFreeText(?string $text): string
{
    if ($text === null || trim($text) === '') {
        return '';
    }
    $sanitized = preg_replace('/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/', '[MASKED_EMAIL]', $text);
    $sanitized = preg_replace('/(?:\+?90\s*)?(?:0\s*)?[1-9]\d{2}\s*\d{3}\s*\d{2}\s*\d{2}/', '[MASKED_PHONE]', $sanitized);
    return trim($sanitized);
}

function escapeCsvFormulaValues(array $record): array
{
    $safe = [];
    foreach ($record as $key => $value) {
        if (is_string($value)) {
            $firstChar = ord($value[0] ?? '');
            $startsWithControl = ($firstChar >= 0 && $firstChar <= 0x1f) || $firstChar === 0x7f;
            if ($startsWithControl || preg_match('/^\s*[=+\-@]/', $value) === 1) {
                $value = "'" . $value;
            }
        }
        $safe[$key] = $value;
    }
    return $safe;
}

try {
    $eligibleRealStudents = "
        SELECT st.id
        FROM students st
        JOIN project_groups pg ON pg.id = st.group_id
        JOIN schools s ON s.id = pg.school_id
        WHERE st.data_status = 'REAL'
          AND pg.data_status = 'REAL'
          AND s.data_status = 'REAL'
    ";

    $stmtQ = $db->query("SELECT q.* FROM questions q WHERE q.data_status = 'REAL' AND q.student_id IN ({$eligibleRealStudents})");
    $questions = $stmtQ->fetchAll(PDO::FETCH_ASSOC);

    $stmtObs = $db->query("SELECT o.* FROM observations o WHERE o.data_status = 'REAL' AND o.student_id IN ({$eligibleRealStudents})");
    $observations = $stmtObs->fetchAll(PDO::FETCH_ASSOC);

    $stmtMeas = $db->query("SELECT m.* FROM measurements m JOIN observations o ON o.id = m.observation_id WHERE m.data_status = 'REAL' AND o.data_status = 'REAL' AND o.student_id IN ({$eligibleRealStudents})");
    $measurements = $stmtMeas->fetchAll(PDO::FETCH_ASSOC);

    $stmtRef = $db->query("SELECT r.* FROM reflections r WHERE r.data_status = 'REAL' AND r.student_id IN ({$eligibleRealStudents})");
    $reflections = $stmtRef->fetchAll(PDO::FETCH_ASSOC);

    $stmtIo = $db->query("SELECT io.* FROM instructor_observations io WHERE io.data_status = 'REAL' AND io.student_id IN ({$eligibleRealStudents})");
    $instructorObservations = $stmtIo->fetchAll(PDO::FETCH_ASSOC);

    $stmtRub = $db->query("SELECT r.* FROM rubric_scores r WHERE r.data_status = 'REAL' AND r.student_id IN ({$eligibleRealStudents})");
    $rubricScores = $stmtRub->fetchAll(PDO::FETCH_ASSOC);

    $stmtMp = $db->query("SELECT mp.* FROM map_points mp WHERE mp.data_status = 'REAL' AND mp.school_id IN (SELECT id FROM schools WHERE data_status = 'REAL')");
    $mapPoints = $stmtMp->fetchAll(PDO::FETCH_ASSOC);

    $stmtSch = $db->query("SELECT * FROM schools WHERE data_status = 'REAL' ORDER BY id");
    $schools = $stmtSch->fetchAll(PDO::FETCH_ASSOC);

    $schoolMap = [];
    foreach ($schools as $index => $sch) {
        $schoolMap[(string) $sch['id']] = 'S' . str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT);
    }

    $records = [];
    foreach ($questions as $q) {
        $studentId = (string) $q['student_id'];
        $stmtCode = $db->prepare('SELECT participant_code FROM student_participant_map WHERE student_id = ? LIMIT 1');
        $stmtCode->execute([$studentId]);
        $codeRow = $stmtCode->fetch(PDO::FETCH_ASSOC);
        $pCode = $codeRow['participant_code'] ?? 'P-ANON';
        $sCode = isset($q['school_id']) && isset($schoolMap[(string) $q['school_id']]) ? $schoolMap[(string) $q['school_id']] : 'S01';

        $relatedObs = array_filter($observations, fn($o) => (string) $o['student_id'] === $studentId);
        $relatedObsIds = array_flip(array_map(fn($o) => (string) $o['id'], $relatedObs));
        $relatedMeas = array_filter($measurements, fn($m) => isset($relatedObsIds[(string) $m['observation_id']]));

        $matchRubric = null;
        foreach ($rubricScores as $r) {
            if ((string) $r['student_id'] === $studentId && (string) $r['dimension_id'] === 'dim-2') {
                $matchRubric = $r;
                break;
            }
        }
        $matchRef = null;
        foreach ($reflections as $ref) {
            if ((string) $ref['student_id'] === $studentId) {
                $matchRef = $ref;
                break;
            }
        }
        $matchIo = null;
        foreach ($instructorObservations as $io) {
            if ((string) $io['student_id'] === $studentId && (int) $io['day_number'] === (int) $q['day_number']) {
                $matchIo = $io;
                break;
            }
        }

        $sanitizedQText = sanitizeFreeText((string) ($q['question_text'] ?? ''));
        $sanitizedRefLearned = sanitizeFreeText((string) ($matchRef['learned'] ?? ''));
        $sanitizedRefUncertain = sanitizeFreeText((string) ($matchRef['uncertain'] ?? ''));
        $sanitizedRefNewQ = sanitizeFreeText((string) ($matchRef['new_question'] ?? ''));
        $sanitizedIONotes = sanitizeFreeText((string) ($matchIo['observation_notes'] ?? ''));

        if (count($relatedMeas) > 0) {
            foreach ($relatedMeas as $m) {
                $records[] = escapeCsvFormulaValues([
                    'participant_code' => $pCode,
                    'school_code' => $sCode,
                    'core_code' => $q['core_id'],
                    'day_number' => $q['day_number'],
                    'variable_name' => $m['variable_name'],
                    'value' => $m['value'],
                    'unit' => $m['unit'],
                    'method' => $m['method'],
                    'behavioral_frequency' => count($relatedMeas),
                    'rubric_dim_inq_score' => $matchRubric ? (int) $matchRubric['score'] : null,
                    'question_text' => $sanitizedQText,
                    'data_status' => $m['data_status'],
                    'analysis_eligible' => $m['data_status'] === 'REAL',
                    'ai_scaffolding_status' => 'not_recorded',
                    'reflection_learned' => $sanitizedRefLearned,
                    'reflection_uncertain' => $sanitizedRefUncertain,
                    'reflection_new_question' => $sanitizedRefNewQ,
                    'instructor_participation_score' => $matchIo ? (int) $matchIo['participation_score'] : null,
                    'instructor_observation_notes' => $sanitizedIONotes,
                    'instructor_pedagogical_flags' => $matchIo['pedagogical_flags'] ?? '',
                ]);
            }
        } else {
            $records[] = escapeCsvFormulaValues([
                'participant_code' => $pCode,
                'school_code' => $sCode,
                'core_code' => $q['core_id'],
                'day_number' => $q['day_number'],
                'variable_name' => 'Araştırma Sorusu Kaydı',
                'value' => 1,
                'unit' => 'adet',
                'method' => 'Soru Türetme',
                'behavioral_frequency' => 1,
                'rubric_dim_inq_score' => $matchRubric ? (int) $matchRubric['score'] : null,
                'question_text' => $sanitizedQText,
                'data_status' => $q['data_status'],
                'analysis_eligible' => $q['data_status'] === 'REAL',
                'ai_scaffolding_status' => 'not_recorded',
                'reflection_learned' => $sanitizedRefLearned,
                'reflection_uncertain' => $sanitizedRefUncertain,
                'reflection_new_question' => $sanitizedRefNewQ,
                'instructor_participation_score' => $matchIo ? (int) $matchIo['participation_score'] : null,
                'instructor_observation_notes' => $sanitizedIONotes,
                'instructor_pedagogical_flags' => $matchIo['pedagogical_flags'] ?? '',
            ]);
        }
    }

    $csvLines = [];
    if (count($records) > 0) {
        $headers = array_keys($records[0]);
        $csvLines[] = implode(',', array_map(fn($h) => '"' . str_replace('"', '""', $h) . '"', $headers));
        foreach ($records as $rec) {
            $rowValues = array_map(function ($v) {
                $str = $v === null ? '' : (string) $v;
                return '"' . str_replace('"', '""', $str) . '"';
            }, array_values($rec));
            $csvLines[] = implode(',', $rowValues);
        }
    }

    $csvContent = implode("\r\n", $csvLines);

    jsonResponse(200, [
        'success' => true,
        'stats' => [
            'total_records' => count($records),
            'questions_count' => count($questions),
            'observations_count' => count($observations),
            'measurements_count' => count($measurements),
            'reflections_count' => count($reflections),
            'instructor_observations_count' => count($instructorObservations),
            'rubric_scores_count' => count($rubricScores),
            'map_points_count' => count($mapPoints),
            'by_day' => [
                'day_1' => count(array_filter($records, fn($r) => (int) $r['day_number'] === 1)),
                'day_2' => count(array_filter($records, fn($r) => (int) $r['day_number'] === 2)),
                'day_3' => count(array_filter($records, fn($r) => (int) $r['day_number'] === 3)),
                'day_4' => count(array_filter($records, fn($r) => (int) $r['day_number'] === 4)),
                'day_5' => count(array_filter($records, fn($r) => (int) $r['day_number'] === 5)),
            ],
        ],
        'csv' => $csvContent,
    ]);
} catch (Throwable $e) {
    respondDatabaseError('ADMIN_EXPORT', $e);
}

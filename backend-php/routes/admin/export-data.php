<?php
declare(strict_types=1);

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if ($user['role'] !== 'ADMIN') {
    jsonResponse(403, ['error' => 'Dışa aktarma yalnızca ADMIN yetkisindedir.']);
}
if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

$db = getDatabaseConnection();

$sources = [
    'questions' => "SELECT pm.participant_code, pg.school_id, c.code AS core_code, a.code AS activity_code, q.day_number, q.question_text, q.status, q.teacher_score, q.data_status FROM questions q JOIN students st ON st.id = q.student_id JOIN project_groups pg ON pg.id = st.group_id LEFT JOIN student_participant_map pm ON pm.student_id = st.id LEFT JOIN cores c ON c.id = q.core_id LEFT JOIN activities a ON a.id = q.activity_id WHERE q.data_status = 'REAL'",
    'observations' => "SELECT pm.participant_code, pg.school_id, c.code AS core_code, a.code AS activity_code, o.observation_text, o.data_status FROM observations o JOIN students st ON st.id = o.student_id JOIN project_groups pg ON pg.id = st.group_id LEFT JOIN student_participant_map pm ON pm.student_id = st.id LEFT JOIN cores c ON c.id = o.core_id LEFT JOIN activities a ON a.id = o.activity_id WHERE o.data_status = 'REAL'",
    'measurements' => "SELECT pm.participant_code, pg.school_id, c.code AS core_code, a.code AS activity_code, m.variable_name, m.value, m.unit, m.method, m.data_status FROM measurements m JOIN observations o ON o.id = m.observation_id JOIN students st ON st.id = o.student_id JOIN project_groups pg ON pg.id = st.group_id LEFT JOIN student_participant_map pm ON pm.student_id = st.id LEFT JOIN cores c ON c.id = o.core_id LEFT JOIN activities a ON a.id = o.activity_id WHERE m.data_status = 'REAL'",
    'reflections' => "SELECT pm.participant_code, pg.school_id, a.code AS activity_code, r.learned, r.uncertain, r.new_question, r.data_status FROM reflections r JOIN students st ON st.id = r.student_id JOIN project_groups pg ON pg.id = st.group_id LEFT JOIN student_participant_map pm ON pm.student_id = st.id LEFT JOIN activities a ON a.id = r.activity_id WHERE r.data_status = 'REAL'",
    'instructor_observations' => "SELECT pm.participant_code, pg.school_id, a.code AS activity_code, io.day_number, io.participation_score, io.observation_notes, io.pedagogical_flags, io.data_status FROM instructor_observations io JOIN students st ON st.id = io.student_id JOIN project_groups pg ON pg.id = st.group_id LEFT JOIN student_participant_map pm ON pm.student_id = st.id LEFT JOIN activities a ON a.id = io.activity_id WHERE io.data_status = 'REAL'",
    'rubrics' => "SELECT pm.participant_code, pg.school_id, a.code AS activity_code, d.code AS dimension_code, r.score, r.feedback, r.data_status FROM rubric_scores r JOIN students st ON st.id = r.student_id JOIN project_groups pg ON pg.id = st.group_id LEFT JOIN student_participant_map pm ON pm.student_id = st.id LEFT JOIN activities a ON a.id = r.activity_id LEFT JOIN learning_dimensions d ON d.id = r.dimension_id WHERE r.data_status = 'REAL'",
    'activity_plans' => "SELECT p.school_id, a.code AS activity_code, p.starts_at, p.ends_at, p.status, p.participant_group, p.completion_notes, p.data_status FROM activity_plans p JOIN activities a ON a.id = p.activity_id WHERE p.data_status = 'REAL'",
    'map_points' => "SELECT mp.school_id, c.code AS core_code, mp.layer_type, mp.data_status FROM map_points mp LEFT JOIN cores c ON c.id = mp.core_id WHERE mp.data_status = 'REAL'"
];

function escapeCsvCell($v): string
{
    $str = $v === null ? '' : (string) $v;
    $firstChar = ord($str[0] ?? '');
    if (($firstChar >= 0 && $firstChar <= 0x1f) || preg_match('/^\s*[=+\-@]/', $str) === 1) {
        $str = "'" . $str;
    }
    return '"' . str_replace('"', '""', $str) . '"';
}

try {
    $dataset = trim((string) ($_GET['dataset'] ?? ''));
    $format = trim((string) ($_GET['format'] ?? 'json'));

    if (!isset($sources[$dataset])) {
        jsonResponse(400, ['error' => 'Geçersiz veri seti.']);
    }
    if (!in_array($format, ['json', 'csv', 'excel'], true)) {
        jsonResponse(400, ['error' => 'Format json, csv veya excel olmalıdır.']);
    }

    $stmtSch = $db->query('SELECT id FROM schools ORDER BY id');
    $schools = $stmtSch->fetchAll(PDO::FETCH_ASSOC);
    $schoolMap = [];
    foreach ($schools as $index => $sch) {
        $schoolMap[(string) $sch['id']] = 'S' . str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT);
    }

    $stmtData = $db->query($sources[$dataset]);
    $rows = $stmtData->fetchAll(PDO::FETCH_ASSOC);

    foreach ($rows as &$row) {
        $schoolId = $row['school_id'] ?? null;
        unset($row['school_id']);
        if ($schoolId !== null) {
            $row['school_code'] = $schoolMap[(string) $schoolId] ?? 'S00';
        }
    }
    unset($row);

    if ($format === 'json') {
        jsonResponse(200, [
            'dataset' => $dataset,
            'recordCount' => count($rows),
            'dataStatus' => 'REAL',
            'records' => $rows,
        ]);
    }

    $csvLines = [];
    if (count($rows) > 0) {
        $columns = array_keys($rows[0]);
        $csvLines[] = implode(',', array_map('escapeCsvCell', $columns));
        foreach ($rows as $row) {
            $csvLines[] = implode(',', array_map('escapeCsvCell', array_values($row)));
        }
    }

    $csvContent = implode("\r\n", $csvLines);
    jsonResponse(200, [
        'dataset' => $dataset,
        'recordCount' => count($rows),
        'format' => $format,
        'content' => $format === 'excel' ? "\xEF\xBB\xBF" . $csvContent : $csvContent,
    ]);
} catch (Throwable $e) {
    respondDatabaseError('ADMIN_EXPORT_DATA', $e);
}

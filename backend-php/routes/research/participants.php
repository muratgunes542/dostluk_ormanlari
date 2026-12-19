<?php
declare(strict_types=1);

if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Unauthorized']);
}

if (!in_array($user['role'], ['ADMIN', 'TEACHER'], true)) {
    jsonResponse(403, ['error' => 'Katılımcı listesi öğretmen ve ADMIN rolüne açıktır.']);
}

try {
    $db = getDatabaseConnection();
    $sv = demoVisibilityClause('st');
    $gv = demoVisibilityClause('g');
    $where = $user['role'] === 'ADMIN' ? '' : 'WHERE t.user_id = ?';
    $andWhere = $where !== '' ? 'AND' : 'WHERE';

    $sql = "SELECT st.id, st.grade_level, st.group_id, pm.participant_code
            FROM students st
            LEFT JOIN student_participant_map pm ON pm.student_id = st.id
            LEFT JOIN project_groups g ON g.id = st.group_id
            LEFT JOIN teachers t ON t.id = g.teacher_id
            {$where} {$andWhere} {$sv} AND {$gv}
            ORDER BY st.id";

    $params = $user['role'] === 'ADMIN' ? [] : [$user['id']];
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse(200, ['students' => $students]);
} catch (Throwable $e) {
    respondDatabaseError('RESEARCH_PARTICIPANTS', $e);
}

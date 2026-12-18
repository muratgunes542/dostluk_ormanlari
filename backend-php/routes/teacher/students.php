<?php
declare(strict_types=1);

use Darkterminal\TursoHttp\LibSQL;

if (requestMethod() !== 'GET') {
    header('Allow: GET');
    jsonResponse(405, ['error' => 'Method not allowed']);
}

$user = getManagementUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if (($user['role'] ?? '') !== 'TEACHER') {
    jsonResponse(403, ['error' => 'Öğretmen rolü gerekli.']);
}

try {
    $students = getDatabaseConnection()->query(
        'SELECT st.id, st.display_name, st.grade_level, st.group_id, pm.participant_code
         FROM students st
         JOIN project_groups g ON g.id = st.group_id
         JOIN schools s ON s.id = g.school_id
         JOIN teachers t ON t.id = g.teacher_id
         LEFT JOIN student_participant_map pm ON pm.student_id = st.id
         WHERE t.user_id = ?
           AND ' . demoVisibilityClause('st') . '
           AND ' . demoVisibilityClause('g') . '
           AND ' . demoVisibilityClause('s') . '
         ORDER BY st.display_name',
        [$user['id']]
    )->fetchArray(LibSQL::LIBSQL_ASSOC);

    jsonResponse(200, ['students' => $students]);
} catch (Throwable $e) {
    respondDatabaseError('TEACHER_STUDENTS', $e);
}

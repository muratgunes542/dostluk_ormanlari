<?php
declare(strict_types=1);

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
    $db = getDatabaseConnection();
    $sql = 'SELECT g.id, g.name, g.school_id, g.grade_level, s.name AS school_name,
                (SELECT COUNT(*) FROM students st
                 WHERE st.group_id = g.id AND ' . demoVisibilityClause('st') . ') AS student_count
         FROM project_groups g
         JOIN teachers t ON t.id = g.teacher_id
         JOIN schools s ON s.id = g.school_id
         WHERE t.user_id = ?
           AND ' . demoVisibilityClause('g') . '
           AND ' . demoVisibilityClause('s');
    $stmt = $db->prepare($sql);
    $stmt->execute([$user['id']]);
    $groups = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse(200, ['groups' => $groups]);
} catch (Throwable $e) {
    respondDatabaseError('TEACHER_GROUPS', $e);
}

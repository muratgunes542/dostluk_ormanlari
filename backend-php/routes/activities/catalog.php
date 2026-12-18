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

try {
    $onlyDemo = ($user['role'] ?? '') === 'DEMO_VIEWER';
    $visibility = demoVisibilityClause('a');

    $activityRows = getDatabaseConnection()->query(
        "SELECT a.id, a.code, a.core_id, c.name AS core_name, a.name,
                a.description, a.objective, a.duration_minutes, a.level,
                a.location, a.initial_curiosity, a.safety_notes, a.nature_ethics,
                a.backpack_items, a.day_number, a.data_status
         FROM activities a
         LEFT JOIN cores c ON c.id = a.core_id
         WHERE a.active = 1 AND {$visibility}"
            . ($onlyDemo ? " AND a.data_status = 'DEMO'" : '')
            . ' ORDER BY a.day_number, a.name'
    )->fetchArray(LibSQL::LIBSQL_ASSOC);

    $stepRows = getDatabaseConnection()->query(
        "SELECT st.id, st.activity_id, st.step_order, st.title, st.description, st.cycle_stage
         FROM activity_steps st
         JOIN activities a ON a.id = st.activity_id
         WHERE " . demoVisibilityClause('a') . '
         ORDER BY st.activity_id, st.step_order'
    )->fetchArray(LibSQL::LIBSQL_ASSOC);

    $stepsByActivity = [];
    foreach ($stepRows as $step) {
        $stepsByActivity[(string) $step['activity_id']][] = $step;
    }

    foreach ($activityRows as &$activity) {
        $activity['steps'] = $stepsByActivity[(string) $activity['id']] ?? [];
    }
    unset($activity);

    jsonResponse(200, ['activities' => $activityRows]);
} catch (Throwable $e) {
    respondDatabaseError('ACTIVITIES_CATALOG', $e);
}

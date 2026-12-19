<?php
declare(strict_types=1);

$user = getAuthUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if ($user['role'] !== 'ADMIN') {
    jsonResponse(403, ['error' => 'Bu işlem yalnızca ADMIN yetkisindedir.']);
}

$db = getDatabaseConnection();
$method = requestMethod();

try {
    if ($method === 'GET') {
        $stmtCurr = $db->query('SELECT is_visible FROM demo_environment_settings WHERE id = 1 LIMIT 1');
        $curr = $stmtCurr->fetch(PDO::FETCH_ASSOC);

        $tables = ['measurements','observations','predictions','questions','reflections','rubric_scores','instructor_observations','map_points','activity_plans','students','project_groups','teachers','activities','users','schools'];
        $counts = [];
        foreach ($tables as $t) {
            $stmtC = $db->query("SELECT COUNT(*) AS count FROM {$t} WHERE data_status = 'DEMO'");
            $rowC = $stmtC->fetch(PDO::FETCH_ASSOC);
            $counts[$t] = (int) ($rowC['count'] ?? 0);
        }

        jsonResponse(200, [
            'dataStatus' => 'DEMO',
            'visibility' => (int) ($curr['is_visible'] ?? 1) === 1 ? 'VISIBLE' : 'HIDDEN',
            'counts' => $counts,
            'confirmationText' => 'DEMO VERİLERİNİ KALICI OLARAK TEMİZLE',
        ]);
    }

    if ($method === 'POST') {
        $body = requestJson();
        $action = (string) ($body['action'] ?? '');

        if ($action === 'hide' || $action === 'show') {
            $visible = $action === 'show' ? 1 : 0;
            $stmtUpd = $db->prepare('UPDATE demo_environment_settings SET is_visible = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1');
            $stmtUpd->execute([$visible, $user['id']]);

            writeAudit((string) $user['id'], 'demo_environment', '1', $action === 'hide' ? 'HIDE_DEMO' : 'SHOW_DEMO', ['visibility' => $visible ? 'VISIBLE' : 'HIDDEN']);
            jsonResponse(200, ['visibility' => $visible ? 'VISIBLE' : 'HIDDEN']);
        }

        jsonResponse(400, ['error' => 'Geçersiz işlem.']);
    }

    header('Allow: GET, POST');
    jsonResponse(405, ['error' => 'Method not allowed']);
} catch (Throwable $e) {
    respondDatabaseError('DEMO_DATA', $e);
}

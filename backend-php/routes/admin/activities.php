<?php
declare(strict_types=1);

$user = getManagementUser();
if ($user === null) {
    jsonResponse(401, ['error' => 'Oturum gerekli.']);
}
if ($user['role'] !== 'ADMIN') {
    jsonResponse(403, ['error' => 'Katalog yönetimi yalnızca ADMIN yetkisindedir.']);
}

$db = getDatabaseConnection();
$method = requestMethod();

try {
    if ($method === 'GET') {
        $includeInactive = trim((string) ($_GET['includeInactive'] ?? ''));
        $visibility = demoVisibilityClause('a');

        $sql = "SELECT a.*, c.name AS core_name FROM activities a LEFT JOIN cores c ON c.id = a.core_id WHERE {$visibility}"
             . ($includeInactive === 'true' ? '' : ' AND a.active = 1')
             . ' ORDER BY a.day_number, a.name';
        $stmtA = $db->query($sql);
        $activities = $stmtA->fetchAll(PDO::FETCH_ASSOC);

        $sqlSteps = "SELECT st.* FROM activity_steps st JOIN activities a ON a.id = st.activity_id WHERE {$visibility} ORDER BY st.activity_id, st.step_order";
        $stmtSt = $db->query($sqlSteps);
        $steps = $stmtSt->fetchAll(PDO::FETCH_ASSOC);

        jsonResponse(200, ['activities' => $activities, 'steps' => $steps]);
    }

    if (!in_array($method, ['POST', 'PUT', 'PATCH'], true)) {
        header('Allow: GET, POST, PUT, PATCH');
        jsonResponse(405, ['error' => 'Method not allowed']);
    }

    $body = requestJson();
    $required = ['code', 'coreId', 'name', 'description', 'objective', 'level', 'location', 'initialCuriosity', 'safetyNotes', 'natureEthics'];

    if ($method === 'POST') {
        foreach ($required as $field) {
            if (empty($body[$field])) {
                jsonResponse(400, ['error' => 'Zorunlu katalog alanları eksik.']);
            }
        }
        if (!in_array($body['level'], ['5-6', '7-8'], true)) {
            jsonResponse(400, ['error' => 'Seviye 5-6 veya 7-8 olmalıdır.']);
        }

        $id = !empty($body['id']) ? (string) $body['id'] : bin2hex(random_bytes(16));
        $duration = (int) ($body['durationMinutes'] ?? 0);
        $day = (int) ($body['dayNumber'] ?? 1);

        if ($duration < 1 || $duration > 1440 || $day < 1 || $day > 5) {
            jsonResponse(400, ['error' => 'Süre veya gün geçersiz.']);
        }

        $materialsStr = json_encode(is_array($body['materials'] ?? null) ? $body['materials'] : [], JSON_UNESCAPED_UNICODE);

        $stmtIns = $db->prepare(
            'INSERT INTO activities (id, code, core_id, name, description, objective, level, duration_minutes, location, initial_curiosity, safety_notes, nature_ethics, backpack_items, day_number, active, data_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)'
        );
        $stmtIns->execute([
            $id,
            trim((string) $body['code']),
            $body['coreId'],
            trim((string) $body['name']),
            trim((string) $body['description']),
            trim((string) $body['objective']),
            $body['level'],
            $duration,
            trim((string) $body['location']),
            trim((string) $body['initialCuriosity']),
            trim((string) $body['safetyNotes']),
            trim((string) $body['natureEthics']),
            $materialsStr,
            $day,
            $body['dataStatus'] ?? 'DEMO'
        ]);

        writeAudit((string) $user['id'], 'activity', $id, 'created');
        jsonResponse(201, ['success' => true, 'id' => $id]);
    }

    $id = trim((string) ($body['id'] ?? ''));
    if ($id === '') {
        jsonResponse(400, ['error' => 'Etkinlik ID zorunludur.']);
    }

    if (isset($body['isActive']) && $body['isActive'] === false) {
        $stmtUpdActive = $db->prepare('UPDATE activities SET active = 0 WHERE id = ?');
        $stmtUpdActive->execute([$id]);
    } else {
        $code = isset($body['code']) ? trim((string) $body['code']) : null;
        if ($code !== null && $code === '') jsonResponse(400, ['error' => 'Etkinlik kodu boş olamaz.']);

        $stmtUpd = $db->prepare(
            'UPDATE activities SET
                code = COALESCE(?, code),
                core_id = COALESCE(?, core_id),
                name = COALESCE(?, name),
                description = COALESCE(?, description),
                objective = COALESCE(?, objective),
                location = COALESCE(?, location),
                initial_curiosity = COALESCE(?, initial_curiosity),
                safety_notes = COALESCE(?, safety_notes),
                nature_ethics = COALESCE(?, nature_ethics),
                backpack_items = COALESCE(?, backpack_items),
                duration_minutes = COALESCE(?, duration_minutes),
                level = COALESCE(?, level),
                day_number = COALESCE(?, day_number),
                active = COALESCE(?, active)
             WHERE id = ?'
        );
        $stmtUpd->execute([
            $code !== '' ? $code : null,
            $body['coreId'] ?? null,
            isset($body['name']) ? trim((string) $body['name']) : null,
            isset($body['description']) ? trim((string) $body['description']) : null,
            isset($body['objective']) ? trim((string) $body['objective']) : null,
            isset($body['location']) ? trim((string) $body['location']) : null,
            isset($body['initialCuriosity']) ? trim((string) $body['initialCuriosity']) : null,
            isset($body['safetyNotes']) ? trim((string) $body['safetyNotes']) : null,
            isset($body['natureEthics']) ? trim((string) $body['natureEthics']) : null,
            isset($body['materials']) ? json_encode($body['materials'], JSON_UNESCAPED_UNICODE) : null,
            isset($body['durationMinutes']) ? (int) $body['durationMinutes'] : null,
            $body['level'] ?? null,
            isset($body['dayNumber']) ? (int) $body['dayNumber'] : null,
            isset($body['isActive']) ? ($body['isActive'] ? 1 : 0) : null,
            $id
        ]);
    }

    if (isset($body['steps']) && is_array($body['steps'])) {
        $stmtDelStep = $db->prepare('DELETE FROM activity_steps WHERE activity_id = ?');
        $stmtDelStep->execute([$id]);

        $stmtInsStep = $db->prepare('INSERT INTO activity_steps (id, activity_id, step_order, title, description, cycle_stage) VALUES (?, ?, ?, ?, ?, ?)');
        foreach ($body['steps'] as $index => $step) {
            $stmtInsStep->execute([
                bin2hex(random_bytes(16)),
                $id,
                $index + 1,
                (string) ($step['title'] ?? ''),
                (string) ($step['description'] ?? ''),
                (string) ($step['cycleStage'] ?? 'KESFET')
            ]);
        }
    }

    writeAudit((string) $user['id'], 'activity', $id, isset($body['isActive']) && $body['isActive'] === false ? 'deactivated' : 'updated');
    jsonResponse(200, ['success' => true, 'id' => $id]);
} catch (Throwable $e) {
    if (str_contains($e->getMessage(), 'UNIQUE')) {
        jsonResponse(409, ['error' => 'Etkinlik kodu kullanımda.']);
    }
    respondDatabaseError('ADMIN_ACTIVITIES', $e);
}

<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

http_response_code(200);

echo json_encode([
    'success' => true,
    'message' => 'Dostluk Ormanları PHP API çalışıyor.',
    'backend' => 'PHP',
    'version' => PHP_VERSION,
    'timestamp' => date(DATE_ATOM),
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

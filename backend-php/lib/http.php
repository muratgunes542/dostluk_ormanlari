<?php
declare(strict_types=1);

function jsonResponse(int $statusCode, array $payload): never
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function requestMethod(): string
{
    return strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
}

function requestJson(): array
{
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || trim($raw) === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function isProductionRequest(): bool
{
    $appEnv = getenv('APP_ENV') ?: ($_ENV['APP_ENV'] ?? '');
    return $appEnv === 'production'
        || getenv('VERCEL') === '1'
        || strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https'
        || strtolower((string) ($_SERVER['HTTPS'] ?? '')) === 'on';
}

function sessionCookieToken(): string
{
    return (string) ($_COOKIE['dostluk_session'] ?? '');
}

function setSessionCookie(?string $token): void
{
    setcookie('dostluk_session', $token ?? '', [
        'expires' => $token === null ? 1 : time() + 86400,
        'path' => '/',
        'secure' => isProductionRequest(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

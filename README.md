# Dostluk Ormanları

Dostluk Ormanları; doğa temelli bilimsel araştırma etkinliklerinin planlanması, uygulanması ve izlenmesi için geliştirilen web uygulamasıdır.

## Kalıcı Üretim ve Geliştirme Mimarisi

- **Frontend:** React 19, TypeScript ve Vite
- **Backend:** PHP 8.2 (PDO tabanlı REST API)
- **API Giriş Noktası:** `backend-php/public/index.php`
- **Veritabanı:** Yerel SQLite (`local.db` veya `backend-php/storage/dostluk_local.sqlite`)

## Geliştirme Ortamını Başlatma

Node.js, npm ve PHP 8.2 (WAMP veya benzeri bir ortam) kurulu bir sistemde, frontend ve PHP backend'i eşzamanlı olarak tek komutla başlatabilirsiniz:

```bash
# Bağımlılıkları yükle
npm ci

# Hem Vite dev server (port 5173) hem de PHP built-in server (port 8787) eşzamanlı başlar
npm run dev:all
```

Alternatif olarak ayrı ayrı başlatmak için:
```bash
# 1. PHP Backend Sunucusu (Port 8787)
npm run php:serve

# 2. Frontend Vite Dev Server (Port 5173)
npm run dev
```

## Diğer Komutlar

```bash
npm run build
npm run lint
npm run test:security
```

## Güvenlik ve Veritabanı Korunması

- SQLite veritabanı (`local.db`) doğrudan web üzerinden erişime karşı `.htaccess` ile korunmaktadır.
- Parolalar Sodium `scrypt` ile güvenli şekilde saklanmakta ve doğrulanmaktadır.
- Oturumlar HttpOnly ve SameSite Strict çerezleri ile yönetilmektedir.

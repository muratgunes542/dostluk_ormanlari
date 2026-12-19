# PHP API Migration Inventory (Aşama 1.1 Güncellenmiş Envanter Raporu)

Bu doküman, Aşama 1.1 doğrulaması kapsamında Node.js API ve PHP backend bileşenlerinin detaylı sayımını, endpoint ve PHP dosya sınıflandırmasını içermektedir.

---

## 1. Endpoint Sayımı Envanteri
- **Benzersiz URL Sayısı:** 27 benzersiz API rotası (ör. `/api/health`, `/api/auth/login`, `/api/admin/users`, `/api/research/questions`, vb.)
- **URL + HTTP Metodu Kombinasyonu Sayısı:** 62 farklı HTTP metot kombinasyonu (GET, POST, PUT, PATCH, DELETE)
- **Toplam Handler Dosyası Sayısı:** 36 handler dosyası (`src/api-handlers/` altında).
*(Not: İlk rapordaki 36 sayısı, doğrudan `src/api-handlers/` altındaki toplam TypeScript handler dosyası sayısını ifade etmektedir).*

## 2. PHP Dosya Sınıflandırması
- **Gerçek HTTP Endpoint Route Dosyaları (10 Adet):**
  1. `routes/system/health.php`
  2. `routes/system/demo-status.php`
  3. `routes/auth/login.php`
  4. `routes/auth/logout.php`
  5. `routes/auth/session.php`
  6. `routes/activities/catalog.php`
  7. `routes/activities/plans.php`
  8. `routes/teacher/groups.php`
  9. `routes/teacher/students.php`
  10. `routes/admin/...` (Taslak aşamasında olanlar)
- **Bootstrap, Config ve Kütüphane Dosyaları (5 Adet):**
  1. `bootstrap.php`
  2. `config/database.php`
  3. `lib/auth.php` (scrypt doğrulama destekli)
  4. `lib/authorization.php`
  5. `lib/http.php`

## 3. Veritabanı Mimarisi Doğrulaması
- PHP backend, `Darkterminal\TursoHttp\LibSQL` paketi üzerinden doğrudan Turso Cloud libSQL HTTP API'sine bağlanmaktadır. MySQL/MariaDB varsayımı yanlıştır; SQLite/libSQL yapısı PHP ile de aynı Turso endpoint'i üzerinden korunmaktadır.

## 4. Kimlik Doğrulama Uyumluluğu
- Node.js tarafında `crypto.scryptSync` ile üretilen `salt:hash` parolalar, PHP tarafında `sodium_crypto_pwhash_scryptsalsa208sha256` ile tam uyumlu şekilde doğrulanabilmektedir. Kullanıcılar parolalarını sıfırlamadan PHP backend ile oturum açabilir.

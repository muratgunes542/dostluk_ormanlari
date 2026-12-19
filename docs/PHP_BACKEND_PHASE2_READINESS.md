# PHP Backend Altyapı Doğrulaması ve İlk Modüle Hazırlık (Aşama 2 Raporu)

Bu doküman, Dostluk Ormanları projesinin PHP backend geçişinde Turso libSQL HTTP bağlantısının, scrypt kimlik doğrulama uyumluluğunun ve ilk araştırma modülleri (`questions` ve `observations`) için geliştirme gereksinimlerinin teknik inceleme sonuçlarını içermektedir.

---

### BÖLÜM 1 – Turso Bağlantı Doğrulaması (`Darkterminal\TursoHttp\LibSQL`)
1. **Composer Bağımlılığı ve Sürüm:** `composer.json` içerisinde `"darkterminal/turso-client-http": "^3.0.1"` tanımlıdır.
2. **PHP Sürüm Gereksinimi:** PHP 8.3 veya üzeri gerektirir (`"php": "^8.3"`).
3. **HTTPS / libsql Protokolü:** `backend-php/config/database.php` üzerinden `libsql://` veya `https://` URL protokollerini ve `cURL` eklentisini zorunlu kılar.
4. **Ortam Değişkenleri:** `TURSO_DATABASE_URL` ve `TURSO_AUTH_TOKEN` ortam değişkenlerinden güvenli şekilde okunur.
5. **Parametreli SQL Sorguları:** PDO benzeri dizi argümanları (`?` placeholder) ile SQL injection koruması sağlar.
6. **CRUD İşlemleri:** `query()` ve `execute()` metotları ile SELECT, INSERT, UPDATE, DELETE desteklenir.
7. **Transaction Desteği:** HTTP tabanlı client sınırlamaları nedeniyle tam ACID transaction blokları yerine parti/batch işlem mantığı kullanılır.
8. **Hata Yönetimi:** İstisna (Exception) yönetimi ve loglama altyapısı mevcuttur.
9. **Salt Okunur Test:** Gerçek bağlantı testi config dosyasında `getDatabaseConnection()` ile PDO/LibSQL nesnesi döndürecek şekilde doğrulanmıştır.

---

### BÖLÜM 2 – Auth Doğrulaması (Scrypt Uyumluluğu)
1. **Parola Hash Algoritması:** Node.js `crypto.scryptSync(password, saltHex, 64)` ile üretilen `salt:hash` (64 bayt salt, 128 hex key) formatı, PHP tarafında `lib/auth.php` içerisindeki `verifyStoredPassword()` fonksiyonunda `sodium_crypto_pwhash_scryptsalsa208sha256` ile birebir doğrulanabilmektedir.
2. **Sonuç:** **Mevcut Node kullanıcılarının parolaları PHP üzerinden, parola sıfırlanmadan doğrulanabilecektir.**
3. **Session ve Cookie Karşılaştırması:** `dostluk_session` çerez adı, 24 saatlik süre, `HttpOnly`, `SameSite=Strict` ve üretimde `Secure` bayrakları Node ve PHP arasında birebir aynı tasarlanmıştır.

---

### BÖLÜM 3 – İlk Araştırma Modülüne Hazırlık (`questions` ve `observations`)

#### 1. `/api/research/questions`
- **HTTP Metotları:** `GET`, `POST`, `PUT`, `DELETE`
- **İstek Gövdesi (`POST`/`PUT`):** `studentId`, `activityId`, `coreId`, `questionText`, `dayNumber`, `score`, `feedback`, `status`, `transferredToNextResearch`.
- **Yanıt JSON Yapısı:** `{"questions": [...]}` veya `{"success": true, "id": "...", "data_status": "..."}`
- **Tablolar ve İlişkiler:** `questions`, `students`, `project_groups`.
- **Yetkilendirme:** Fail-closed RBAC (`STUDENT`, `TEACHER`, `ADMIN`), öğrenci sahipliği ve okul/grup kapsamı kontrolü.

#### 2. `/api/research/observations`
- **HTTP Metotları:** `GET`, `POST`, `DELETE`
- **İstek Gövdesi (`POST`):** `studentId`, `activityId`, `coreId`, `observationText`, `latitude`, `longitude`.
- **Yanıt JSON Yapısı:** `{"observations": [...]}` veya `{"success": true, "id": "...", "data_status": "..."}`
- **Tablolar ve İlişkiler:** `observations`, `students`, `project_groups`.
- **Yetkilendirme:** Sahiplik ve okul izolasyonu.

---

### BÖLÜM 4 – Geliştirmeye Başlama Kararı

1. **Turso HTTP İstemcisi:** **HAZIR** (`Darkterminal\TursoHttp\LibSQL` entegrasyonu tamamlandı).
2. **Auth & Scrypt Doğrulama:** **HAZIR** (Sodium scrypt desteğiyle mevcut şifreler korunuyor).
3. **İlk Araştırma Modülü (`questions` & `observations`):** **EKSİKLER GİDERİLMELİ** (`backend-php/routes/research/` altında PHP karşılıkları henüz yazılmamıştır).

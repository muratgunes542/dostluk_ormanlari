# DOSTLUK ORMANLARI – API REFACTOR FINDINGS (MİMARİ İNCELEME BULGULARI)

Bu doküman, `C:\Users\Legion\IdeaProjects\dostluk_ormanlari` projesindeki tüm API kaynak kodlarının, Vercel Serverless Functions handler yapısının, libSQL / Turso veritabanı bağlantı mimarisinin, kimlik doğrulama/yetkilendirme mekanizmalarının ve ortam uyumluluklarının incelenmesi sonucunda elde edilen teknik bulguları içermektedir.

---

## 1. Genel Mimarisi İncelemesi ve Kök Neden Analizi

### 1.1 Ortak Helper ve Kod Tekrarları
- **Çerez Ayrıştırma (`parseCookies` / `cookies`):** `api/auth/logout.ts`, `api/auth/me.ts`, `api/auth/session.ts`, `api/research/context.ts`, `api/research/instructor-observations.ts`, `api/research/map-points.ts`, `api/research/measurements.ts`, `api/research/observations.ts`, `api/research/questions.ts`, `api/research/reflections.ts`, `api/research/rubrics.ts` ve `api/admin/export.ts` dosyalarında çerez okumak için aynı string ayrıştırma fonksiyonu **12 farklı dosyada kopyalanmıştır**.
- **Yönetici/Kullanıcı Doğrulama (`getManagementUser` vs `getSessionUser`):** `api/lib/adminSecurity.ts` içindeki `getManagementUser` ile `src/server/auth.ts` içindeki `getSessionUser` iki ayrı helper olarak mevcuttur. Her iki fonksiyon da `dostluk_session` çerezini okur; ancak biri `req` parametresi alırken diğeri raw cookie string alır.
- **Veritabanı Hata Yönetimi (`respondDatabaseError`):** Bazı dosyalarda (`api/lib/databaseError.ts`) standart hata yanıtı kullanılırken, bazılarında `res.status(500).json({ error: err.message })` şeklinde ham hata mesajları istemciye sızdırılmaktadır.

---

## 2. Kritik İnceleme Alanları

### A. Production ve Local Uyumluluğu (Vercel Serverless Function Compatibility)

1. **Vercel Handler İmzaları ve Nesne Yardımcıları:**
   - Vercel Node.js Serverless runtime, standart Connect/Express tarzı `(req, res)` nesneleri sunar. Yerel geliştirme ortamında `vite.config.ts` içerisindeki `apiDevPlugin()` middleware'i `res.status(code)` ve `res.json(data)` yardımcılarını dinamik olarak monkey-patch etmektedir.
   - *Bulgu:* `api/demo-status.ts` içinde `res.setHeader?.('Cache-Control', 'no-store')` opsiyonel zincirleme kullanılmış, ancak diğer bazı uç noktalarda `res.setHeader` doğrudan çağrılmıştır. Yerelde Vite middleware'i bu metodları sağlarken Vercel serverless ortamında HTTP response başlıkları veya status kodları farklı davranabilir.

2. **Veritabanı Bağlantı Yaşam Döngüsü (`src/lib/db.ts`):**
   - Serverless fonksiyonlar ortamında her HTTP isteğinde `db` istemcisi global modül seviyesinde bir kez başlatılır (`createClient`). Turso Cloud `libsql://` HTTP protokolünü kullandığı için bağlantı havuzlama (pooling) gerektirmez ve stateless çalışır.
   - *Yerel ve Prod Ayrımı:* `src/lib/db.ts` içinde `process.env.TURSO_DATABASE_URL` yoksa yerelde `file:demo-preview.db` kullanılır. Production ortamında (`NODE_ENV === 'production'`) URL şartı mevcuttur.

3. **Vercel Routing ve Dosya Eşleşmesi (`vercel.json`):**
   - `vercel.json` yapılandırmasında `"functions": { "api/**/*.ts": { "maxDuration": 30 } }` kuralı mevcuttur. Vercel build sürecinde `api/` altındaki `.ts` dosyalarını otomatik olarak tekil Serverless Function olarak paketler.

---

### B. Kimlik Doğrulama ve Yetkilendirme (Authentication & Authorization)

1. **Oturum Oluşturma ve Cookie Ayarları (`api/auth/login.ts` & `src/server/auth.ts`):**
   - Giriş uç noktasında e-posta `LOWER(email) = LOWER(?)` kısıtıyla büyük/küçük harf duyarsız kontrol edilir.
   - Parola doğrulaması sunucu tarafında `scrypt` algoritması ile `crypto.timingSafeEqual` kullanılarak güvenli biçimde yapılır.
   - `dostluk_session` çerezi `HttpOnly`, `SameSite=strict` ve production ortamında `Secure` olarak set edilir.

2. **Rol Bazlı Yetkilendirme Kapsamı (RBAC & Scope Isolation):**
   - `STUDENT`: `api/research/*.ts` içinde `getOwnStudentId(user)` ile yalnızca kendi verilerine erişebilir.
   - `TEACHER`: `canTeacherAccessGroup` ve `canReadStudentData` ile yalnızca kendi okuluna (`school_id`) ve atandığı gruba (`teacher_id`) bağlı verileri okuyabilir ve değiştirebilir.
   - `DEMO_VIEWER`: `isUnprivilegedRole` kontrolü ile tüm yazma/silme (`POST`, `PUT`, `DELETE`) istekleri `403 Forbidden` ile reddedilir.
   - `ADMIN`: Tüm okul ve kullanıcılar üzerinde tam yetkilidir.

---

### C. Veritabanı ve Şema Güvenliği

1. **Tüm Endpointlerin DB Bağlantısı:**
   - Tüm uç noktalar istisnasız `src/lib/db.ts` üzerindeki `db` istemcisini kullanmaktadır. Bağımsız ikinci bir DB istemcisi bulunmamaktadır.
2. **Fail-Closed `data_status` Doğrulaması:**
   - Araştırma POST uç noktalarında `getVerifiedDataStatus(user)` kullanılarak `data_status` etiketi istemciden bağımsız şekilde sunucudan verilir (`REAL` veya `DEMO`). Statüsü belirlenemeyen kullanıcıların verileri kaydedilmez.
3. **Mükerrer Kayıt (Idempotency) Koruması:**
   - Araştırma POST uç noktaları (`observations`, `measurements`, `reflections`, `instructor-observations`, `map-points`, `questions`) `beginIdempotency`, `completeIdempotency`, `abortIdempotency` mekanizmalarını kullanarak tekrarlanan isteklerde mükerrer kayıt oluşmasını engeller.

---

### D. Güvenlik ve Veri Gizliliği (Privacy & PII)

1. **Anonimleştirilmiş Akademik İhraç (`api/admin/export-data.ts` & `api/admin/export.ts`):**
   - Çıktıda ad, soyad, e-posta, telefon ve gerçek veritabanı UUID değerleri kesinlikle bulunmaz.
   - `student_participant_map` tablosu kullanılarak sabit ve kalıcı `P-XXXXX` katılımcı kodları ve `S01`, `S02` okul kodları üretilir.
   - Serbest metinlerdeki e-posta ve telefonlar `sanitizeFreeText` ile `[MASKED_EMAIL]` ve `[MASKED_PHONE]` olarak filtrelenir.

---

## 3. Tespit Edilen Öncelikli İyileştirme Noktaları (Summary of Findings)

| Konu | Dosya Referansı | İnceleme Detayı | Önem Derecesi |
|---|---|---|---|
| **Çerez Ayrıştırma Kod Tekrarı** | 12 ayrı `api/` dosyası | `parseCookies` fonksiyonu her dosyada kopyalanmıştır. `api/lib/http.ts` içine taşınmalıdır. | ORTA (MEDIUM) |
| **Auth Helper Çiftliği** | `api/lib/adminSecurity.ts` vs `src/server/auth.ts` | Oturum doğrulama iki ayrı helper üzerinden yürütülmektedir. Tekilleştirilmelidir. | ORTA (MEDIUM) |
| **Hata Yanıt Formatı** | `api/research/*.ts` vs `api/lib/databaseError.ts` | Bazı uç noktalar ham `err.message` dönerken bazıları `respondDatabaseError` kullanır. | DÜŞÜK (LOW) |
| **Response Helper Eksikliği** | `api/*.ts` handler'ları | `res.status().json()` kalıbı Vercel/Connect uyumluluğu için standart bir `respond(res, status, data)` yardımcısı ile sarmalanabilir. | DÜŞÜK (LOW) |

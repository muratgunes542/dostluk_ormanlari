# Dostluk Ormanları — Mevcut API Mimarisi

Bu belge kaynak kodun 14 Aralık 2026 tarihli salt okunur incelemesini yansıtır. Önceki aşama raporlarındaki hedef mimariyi değil, depodaki gerçek kullanım biçimini tarif eder.

## İstek akışları

```text
Browser
  ├─ Local: Vite apiDevPlugin → api/**/*.ts handler
  └─ Vercel: api/**/*.ts serverless function (vercel.json)
        └─ src/lib/db.ts → @libsql/client → file DB (development) / Turso (production)
```

Vite middleware URL’yi `api/` altındaki handler dosyasına eşler, JSON body/query sağlar ve Node response nesnesine `status()` / `json()` yardımcıları ekler. Vercel üretim yolu bu incelemede çalıştırılmadı.

## Ortak modüller

| Modül | Mevcut sorumluluk | Kullanım notu |
|---|---|---|
| `api/lib/http.ts` | Cookie ayrıştırma, `sendJson`, `sendError` | Bir kısım auth/research/export kodu kullanıyor; endpointlerin tamamı değil. |
| `api/lib/auth.ts` | `getAuthUser`, `requireAuthUser`, `requireRoleUser` | `me`, `session`, çoğu research endpointi ve `admin/export` kullanıyor; adminSecurity ayrı `getManagementUser` sarmalayıcısını tutuyor. |
| `api/lib/validation.ts` | Skor, gün, koordinat ve metin validator’ları | Tanımlı; ortak validasyon standardı olduğu tüm endpointler için doğrulanmadı. |
| `api/lib/permissions.ts` | Yönetim rolü/okul/rol fonksiyonları | Mevcut endpointlerin tamamı tarafından merkezi olarak kullanılmıyor. |
| `api/lib/adminSecurity.ts` | Yönetim oturumu, okul kontrolü, audit, geçici parola | `getSessionUser` çağırarak auth modülünden ayrı bir arayüz sunuyor. |
| `api/lib/databaseError.ts` | Yönetim DB hatası yanıtı | Bazı yönetim API’lerinde mevcut; research uçlarında hata mesajı biçimi farklı. |
| `src/server/auth.ts` | Scrypt parola doğrulama, session CRUD, rol yardımcıları ve veri statüsü | Session create/delete ve expired/disabled session temizliği DB yazımı yapabilir. |
| `src/server/demoEnvironment.ts` | Demo görünürlük sorgu filtresi/ayarları | Yönetim ve bazı öğretmen ekranı endpointlerinde kullanılıyor; tüm API’lere genellenmiş değil. |

## Route grupları

- `api/auth/`: login, logout, me, session.
- `api/admin/`: kullanıcı, okul, grup, aktivite, export ve demo yönetimi.
- `api/research/`: context, questions, observations, measurements, reflections, instructor observations, rubrics, map points ve yardımcı veri uçları.
- `api/teacher/`: teacher groups/students.
- `api/activities/`: katalog ve planlama.
- Üst seviye: health ve demo-status.

## Kimlik ve veri güvenliği

Login parolaları scrypt ile doğrulanır; session token DB’de hash’li tutulur ve cookie `HttpOnly`, `SameSite=Strict`, production’da `Secure` olacak şekilde ayarlanır. Handler’lar auth için üç kullanım biçimine ayrılıyor: `getAuthUser`, `getManagementUser`, legacy `getSessionUser`/cookie. Araştırma endpointlerinde rol, öğrenci sahipliği, okul/grup kapsamı, data_status ve idempotency kontrolleri bulunabiliyor; tüm endpointler için ortak bir uygulama standardı ve bütünleşik test kanıtı yok.

İki export route’u vardır. `export-data.ts` dataset SQL’lerinde REAL statüsü filtreliyor. Ana `export.ts` de temel bazı araştırma tablolarını REAL ile alırken reflections, rubrics ve organizasyon tablolarını statü filtresiz alıyor. Bu nedenle ana export için veri ayrımı riski mevcuttur.

## DB ve migration mimarisi

`src/lib/db.ts` development’ta `TURSO_DATABASE_URL` yoksa `demo-preview.db` seçer; production’da URL zorunludur. DB label loglanır, bağlantı URL/token değerleri yazdırılmaz. `src/server/migrate.ts` dosya adlarını sıralayıp eksik migration’ları uygular; bu komut yazımlıdır ve bu doğrulama aşamasında çalıştırılmadı.

14 Aralık salt okunur durumu: `local.db` ve yedeği 001; `demo-preview.db` 001–005. Vercel’de `api/**/*.ts` için 30 saniye fonksiyon süresi belirtilmiş. `tsconfig.json` yalnızca `src` içerdiğinden standart build, API dosyalarının tümünü TypeScript kontrolüne dahil etmez.

## Doğrulama sınırı

Bu aşamada build, lint ve diff check çalıştırıldı. Test süiti, DB erişimli endpointler, login/session ve Vercel deployment çalıştırılmadı. Bu mimari harita production onayı yerine geçmez. Ayrıntılı bulgular: [Aşama 5 raporu](api-refactor-phase-5-report.md).

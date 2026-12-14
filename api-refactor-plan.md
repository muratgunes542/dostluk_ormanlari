# DOSTLUK ORMANLARI – API REFACTOR PLAN (GÜVENLİ YOL HARİTASI VE MİMARİ PLAN)

Bu doküman, `api/` dizinindeki Vercel Serverless Function handler'larının sürdürülebilirliğini, okunabilirliğini, performansını ve yerel/canlı ortam uyumluluğunu artırmak amacıyla önerilen kademeli refactor planını sunmaktadır.

---

## 1. Önerilen Ortak Modül Mimarisi (`api/lib/`)

Refactor sürecinde mevcut çalışan kodlar bozulmadan, aşağıdaki ortak yardımcı kütüphaneler (`api/lib/`) altında toplanacaktır:

1. **`api/lib/http.ts`**:
   - HTTP isteklerinden çerezleri ayrıştırma (`parseCookies(req)`).
   - Standart JSON yanıt sarmalayıcıları (`sendJson(res, statusCode, data)`).
   - CORS ve `Cache-Control` başlık yardımcıları.
2. **`api/lib/auth.ts`**:
   - `req` nesnesinden doğrudan oturum açmış kullanıcıyı doğrulama (`getAuthUser(req)`).
   - `getSessionUser` ve `getManagementUser` mantıklarını tekilleştirme.
3. **`api/lib/errors.ts`**:
   - Güvenli hata yanıtları üretme (`sendError(res, statusCode, message)`).
   - Hassas veritabanı/sunucu detaylarının istemciye sızmasını engelleme.
4. **`api/lib/validation.ts`**:
   - Gelen `req.body` ve `req.query` parametrelerinin tür ve sınır kontrolleri (1–4 rubrik puanı, 1–5 gün sayısı, enlem/boylam sınırları).
5. **`api/lib/permissions.ts`**:
   - `ADMIN`, `TEACHER`, `STUDENT`, `SCHOOL_ADMIN`, `DEMO_VIEWER` rol ve okul/grup kapsam izin kontrollerinin merkezi olarak yapılması.

---

## 2. Kademeli Uygulama Sırası (Phase-by-Phase Plan)

### Aşama 1: Ortak Kütüphanelerin Hazırlanması (`api/lib/`)
- `api/lib/http.ts`, `api/lib/auth.ts`, `api/lib/errors.ts` modüllerinin oluşturulması.
- Mevcut hiçbir endpoint değiştirilmeden yeni kütüphanelerin birim testlerle doğrulanması.

### Aşama 2: Auth ve Oturum Uç Noktalarının Refactor Edilmesi
- `api/auth/login.ts`, `logout.ts`, `session.ts`, `me.ts` dosyalarının yeni `api/lib/` yardımcıları kullanılarak sadeleştirilmesi.
- Mevcut çerez (`dostluk_session`) ve scrypt parola doğrulama sözleşmesinin birebir korunması.

### Aşama 3: Araştırma Veri Uç Noktalarının Refactor Edilmesi (`api/research/`)
- `questions.ts`, `observations.ts`, `measurements.ts`, `reflections.ts`, `instructor-observations.ts`, `rubrics.ts`, `map-points.ts` uç noktalarında tekrarlanan çerez ve yetki kontrollerinin `api/lib/` yardımcılarıyla değiştirilmesi.
- Idempotency ve fail-closed `data_status` kontrollerinin aynen muhafaza edilmesi.

### Aşama 4: Yönetim ve İhraç Uç Noktalarının Refactor Edilmesi (`api/admin/`)
- `export.ts`, `export-data.ts`, `users.ts`, `schools.ts`, `groups.ts`, `activities.ts` uç noktalarının sadeleştirilmesi.
- PII maskeleme (`sanitizeFreeText`) ve anonim katılımcı kodu (`student_participant_map`) mantığının korunması.

---

## 3. Değişmeyecek Garantiler (Guarantees)
- **Sözleşme Koruması:** Tüm API uç noktalarının HTTP metodları (`GET`, `POST`, `PUT`, `DELETE`), istek parametreleri ve JSON yanıt formatları birebir aynı kalacaktır.
- **Veritabanı Güvenliği:** Şema değişikliği yapılmayacak, hiçbir veritabanı verisi veya kullanıcı hesabı silinmeyecektir.
- **Test Süiti Koruması:** `npm run test:security` içindeki 17 otomatik entegrasyon testi her aşamadan sonra %100 yeşil kalacaktır.

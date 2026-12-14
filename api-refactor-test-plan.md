# DOSTLUK ORMANLARI – API REFACTOR TEST PLAN (OTOMATİK VE MANUEL TEST PLANI)

Bu doküman, API mimarisinde gerçekleştirilecek refactor işlemleri sonrasında sistemin %100 kararlı, güvenli ve geriye dönük uyumlu olduğunu doğrulamak amacıyla uygulanacak test senaryolarını ve kabul kriterlerini içermektedir.

---

## 1. Test Kategorileri ve Kabul Kriterleri (10 Temel Test)

| Test No | Test Kategorisi | Test Senaryosu | Beklenen HTTP Status | Kabul Kriteri |
|---|---|---|---|---|
| **T-01** | API Endpoint Erişilebilirlik | `/api/health` uç noktasına GET isteği | `200 OK` | `status: "healthy"`, `database: "connected"` dönmeli. |
| **T-02** | Login ve Logout | Doğru ve yanlış parolalarla `POST /api/auth/login` ve `logout` | `200 OK` / `401 Unauthorized` | Yanlış parolada 401; doğru parolada 200 ve `dostluk_session` HttpOnly cookie set edilmeli. Logout ile çerez silinmeli. |
| **T-03** | Session Doğrulama | `GET /api/auth/session` ile aktif oturum sorgulama | `200 OK` / `401 Unauthorized` | Oturumu olan kullanıcı için `authenticated: true` ve profil dönmeli. |
| **T-04** | ADMIN Yetki Testi | `ADMIN` rolü ile `/api/admin/users`, `/api/admin/export` erişimi | `200 OK` | Admin yetkili işlemlere tam erişim sağlamalı. |
| **T-05** | TEACHER Yetki Testi | `TEACHER` rolünün kendi okulu ve grubuna veri ekleme/okuması | `200 OK` / `403 Forbidden` | Öğretmen kendi grubuna işlem yapabilmeli; başkasının grubuna erişimde 403 almalı. |
| **T-06** | Yetkisiz Erişim Testi | Oturum açmamış isteklerle korumalı uç noktalara POST/GET | `401 Unauthorized` | Oturumu bulunmayan tüm yetkisiz istekler 401 ile engellenmeli. |
| **T-07** | Veritabanı Bağlantı Testi | libSQL / Turso Cloud ve SQLite bağlantı dayanıklılığı | `200 OK` | PRAGMA foreign_keys aktif olmalı, DB kısıtları çalışmalı. |
| **T-08** | Araştırma CRUD İşlemleri | Soru, gözlem, ölçüm, yansıtma, rubrik ekleme/güncelleme/silme | `201 Created` / `200 OK` | `data_status` sunucu tarafından verilmeli, mükerrer kayıt oluşmamalı (Idempotency). |
| **T-09** | Local / Prod Uyumluluğu | Vite dev middleware ve Vercel Serverless Function ortamları | `200 OK` | Uç noktalar her iki ortamda da aynı yanıt sözleşmesini vermeli. |
| **T-10** | Vercel Deployment Testi | Vercel build ve serverless function paketleme | `200 OK` | `npm run build` hatasız tamamlanmalı, Vercel build 0 hata ile dağıtılmalı. |

---

## 2. Doğrulama Komutları (Automated Test Execution)

Refactor adımlarının her aşamasında aşağıdaki komutlar sırayla çalıştırılarak doğrulanacaktır:

1. **Otomatik Güvenlik ve Entegrasyon Test Süiti:**
   ```bash
   npm run test:security
   ```
   *(Tüm 17 izole test süitinin 100% PASSED olması şarttır.)*

2. **TypeScript ve Vite Production Derleme Kontrolü:**
   ```bash
   npm run build
   ```
   *(Derlemenin 0 hata ile `Exit Code: 0` vermesi şarttır.)*

3. **Linter ve Kod Standartları Kontrolü:**
   ```bash
   npm run lint
   ```
   *(Sıfır hata ile tamamlanması şarttır.)*

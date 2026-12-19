# DOSTLUK ORMANLARI – PHP API GEÇİŞİ DENETİM RAPORU

Bu doküman, Dostluk Ormanları projesindeki React front-end API isteklerini, Node.js backend (`src/api-handlers/`) katmanını ve `backend-php/` altındaki PHP 8.2 + PDO + SQLite altyapısını salt okunur (read-only) denetim sonuçlarıyla belgelemektedir.

---

## 1. Mevcut Backend Durumu
- **Node.js API Mimari:** `src/api-handlers/` ve `server-routes/` altında 36 tamamlanmış TypeScript endpoint handler'ı mevcuttur ve izole güvenlik testlerinden 18/18 başarı ile geçmektedir.
- **PHP Backend Mimari:** `backend-php/` dizininde SQLite (`backend-php/storage/dostluk_local.sqlite`) bağlantılı PDO yapısı yapılandırılmıştır. Ancak `backend-php/public/index.php` içerisinde yalnızca **4 route** kayıtlıdır.

---

## 2. Frontend API Envanteri (30 Benzersiz Ön Yüz Çağrısı)
- `/api/health` (`DemoBanner.tsx:10`)
- `/api/demo-status` (`DemoBanner.tsx:10`, `DemoGuide.tsx:2`)
- `/api/auth/login` (`AuthContext.tsx:51`)
- `/api/auth/logout` (`AuthContext.tsx:90`)
- `/api/auth/session` (`AuthContext.tsx:24`)
- `/api/auth/me` (`AuthContext.tsx:24`)
- `/api/activities/catalog` (`NatureObservationForm.tsx:31`, `StudentReflectionForm.tsx:17`, `DayResearchFlow.tsx:22`, `QuestionPoolPage.tsx:13`, `StudentDashboard.tsx:28`)
- `/api/activities/plans` (`TeacherDashboard.tsx:21`, `TeacherActivitiesPage.tsx:5`, `AdminDashboard.tsx:7`)
- `/api/teacher/groups` (`TeacherStudentsPage.tsx:5`, `TeacherActivitiesPage.tsx:5`)
- `/api/teacher/students` (`TeacherStudentsPage.tsx:5`)
- `/api/admin/users` (`AdminManagementPage.tsx:16`, `AdminDashboard.tsx:7`)
- `/api/admin/schools` (`AdminDashboard.tsx:7`, `AdminManagementPage.tsx:16`)
- `/api/admin/groups` (`AdminManagementPage.tsx:16`)
- `/api/admin/activities` (`AdminDemoPage.tsx:5`)
- `/api/admin/export` (`AdminDataExportPage.tsx:8`)
- `/api/admin/export-data` (`AdminDataExportPage.tsx:8`)
- `/api/admin/demo-audit` (`AdminDemoPage.tsx:5`)
- `/api/admin/demo-data` (`AdminDemoPage.tsx:5`)
- `/api/admin/demo-seed` (`AdminDemoPage.tsx:5`)
- `/api/research/questions` (`ScienceContext.tsx:199`, `218`, `272`)
- `/api/research/observations` (`ScienceContext.tsx:351`, `401`)
- `/api/research/measurements` (`ScienceContext.tsx:366`, `402`, `426`)
- `/api/research/reflections` (`ScienceContext.tsx:463`, `481`)
- `/api/research/rubrics` (`ScienceContext.tsx:254`, `573`)
- `/api/research/map-points` (`ScientificMapPage.tsx:15`, `ScienceContext.tsx:381`)
- `/api/research/instructor-observations` (`InstructorObservationForm.tsx:21`, `ScienceContext.tsx:527`)
- `/api/research/context` (`ScientificPortfolio.tsx:20`, `ParticipationCertificate.tsx:10`)
- `/api/research/dimensions` (`RubricEvaluationForm.tsx:21`)
- `/api/research/participants` (`InstructorObservationForm.tsx:21`, `RubricEvaluationForm.tsx:21`)
- `/api/research/predictions` (`DayResearchFlow.tsx:58`)

---

## 3. PHP Route Envanteri (10 Fiziksel Rota Dosyası)
- `routes/system/health.php` (Satır 1–50)
- `routes/system/demo-status.php` (Satır 1–10)
- `routes/auth/login.php` (Satır 1–80)
- `routes/auth/logout.php` (Satır 1–17)
- `routes/auth/session.php` (Satır 1–20)
- `routes/activities/catalog.php` (Satır 1–54)
- `routes/activities/plans.php` (Satır 1–345)
- `routes/teacher/groups.php` (Satır 1–37)
- `routes/teacher/students.php` (Satır 1–39)

---

## 4. Frontend-Backend Eşleştirme Tablosu

| HTTP Metodu | API Adresi | React Dosyası | PHP Route Dosyası | Auth | SQLite Tabloları | Durum |
|---|---|---|---|---|---|---|
| `GET` | `/api/health` | `DemoBanner.tsx:10` | `routes/system/health.php` | Hayır | `users, schools` | **uyumsuz** |
| `GET` | `/api/demo-status` | `DemoBanner.tsx:10` | `routes/system/demo-status.php` | Hayır | `demo_environment_settings` | **uyumsuz** |
| `POST` | `/api/auth/login` | `AuthContext.tsx:51` | `routes/auth/login.php` | Hayır | `users, sessions` | **uyumsuz** |
| `POST` | `/api/auth/logout` | `AuthContext.tsx:90` | `routes/auth/logout.php` | Evet | `sessions` | **uyumsuz** |
| `GET` | `/api/auth/session` | `AuthContext.tsx:24` | `routes/auth/session.php` | Evet | `sessions, users` | **uyumsuz** |
| `GET` | `/api/activities/catalog` | `NatureObservationForm.tsx:31` | `routes/activities/catalog.php` | Evet | `activities, cores, activity_steps` | **uyumsuz** |
| `GET/POST/PUT` | `/api/activities/plans` | `TeacherDashboard.tsx:21` | `routes/activities/plans.php` | Evet | `activity_plans, activities, schools` | **uyumsuz** |
| `GET` | `/api/teacher/groups` | `TeacherStudentsPage.tsx:5` | `routes/teacher/groups.php` | Evet | `project_groups, teachers, schools` | **uyumsuz** |
| `GET` | `/api/teacher/students` | `TeacherStudentsPage.tsx:5` | `routes/teacher/students.php` | Evet | `students, project_groups` | **uyumsuz** |
| `GET/POST/PUT` | `/api/admin/users` | `AdminManagementPage.tsx:16` | *(Yok)* | Evet | `users, schools, teachers` | **eksik** |
| `GET/POST/PUT` | `/api/admin/schools` | `AdminDashboard.tsx:7` | *(Yok)* | Evet | `schools` | **eksik** |
| `GET/POST/PUT` | `/api/admin/groups` | `AdminManagementPage.tsx:16` | *(Yok)* | Evet | `project_groups` | **eksik** |
| `GET/POST/PUT` | `/api/admin/activities` | `AdminDemoPage.tsx:5` | *(Yok)* | Evet | `activities` | **eksik** |
| `GET` | `/api/admin/export` | `AdminDataExportPage.tsx:8` | *(Yok)* | Evet | Tüm araştırma tabloları | **eksik** |
| `GET` | `/api/admin/export-data` | `AdminDataExportPage.tsx:8` | *(Yok)* | Evet | Tüm araştırma tabloları | **eksik** |
| `GET/POST/PUT/DELETE` | `/api/research/questions` | `ScienceContext.tsx:199` | *(Yok)* | Evet | `questions` | **eksik** |
| `GET/POST/DELETE` | `/api/research/observations` | `ScienceContext.tsx:351` | *(Yok)* | Evet | `observations` | **eksik** |
| `GET/POST/DELETE` | `/api/research/measurements` | `ScienceContext.tsx:366` | *(Yok)* | Evet | `measurements` | **eksik** |
| `GET/POST/DELETE` | `/api/research/reflections` | `ScienceContext.tsx:463` | *(Yok)* | Evet | `reflections` | **eksik** |
| `GET/POST/PUT/DELETE` | `/api/research/rubrics` | `ScienceContext.tsx:254` | *(Yok)* | Evet | `rubric_scores` | **eksik** |
| `GET/POST/DELETE` | `/api/research/map-points` | `ScientificMapPage.tsx:15` | *(Yok)* | Evet | `map_points` | **eksik** |
| `GET/POST/DELETE` | `/api/research/instructor-observations` | `InstructorObservationForm.tsx:21` | *(Yok)* | Evet | `instructor_observations` | **eksik** |
| `GET` | `/api/research/context` | `ScientificPortfolio.tsx:20` | *(Yok)* | Evet | `schools, cores, dimensions` | **eksik** |

---

## 5. Eksik Route Kayıtları
1. **`backend-php/public/index.php` İçi Kayıtsızlık:** `routes/system/demo-status.php`, `routes/activities/catalog.php`, `routes/activities/plans.php`, `routes/teacher/groups.php` ve `routes/teacher/students.php` dosyaları `backend-php/routes/` klasöründe mevcut olmasına rağmen `backend-php/public/index.php` (Satır 8–13) `$routes` dizisine eklenmemiştir. Bu isteklere varsayılan olarak HTTP 404 yanıtı dönmektedir.
2. **21 Eksik PHP Endpoint'i:** Tüm `/api/admin/*` ve `/api/research/*` uç noktaları için henüz PHP dosya karşılığı bulunmamaktadır.

---

## 6. SQL/Şema ve Sürücü Uyumsuzlukları (Kritik Sürücü Çakışması)
- **Kritik Uyumsuzluk (`PDOStatement::fetchArray()` Hatası):**
  `backend-php/config/database.php` (Satır 16–25) içerisindeki `getDatabaseConnection()` fonksiyonu yerel SQLite dosyasına bağlanan standart bir PHP **`PDO`** nesnesi döndürmektedir.
  Ancak `routes/activities/catalog.php` (Satır 28), `routes/activities/plans.php` (Satır 24), `routes/auth/login.php` (Satır 24) ve `lib/auth.php` (Satır 91) dosyalarında PDO üzerinden gelen sorgu sonuçları `->fetchArray(LibSQL::LIBSQL_ASSOC)` metoduyla okunmaya çalışılmaktadır.
  PHP `PDOStatement` sınıfında `fetchArray()` metodu mevcut olmadığından, bu uç noktalar çağrıldığında fatal `Error: Call to undefined method PDOStatement::fetchArray()` hatası vermekte ve HTTP 500 dönmektedir.

---

## 7. Güvenlik ve Oturum Riskleri
- `sodium_crypto_pwhash_scryptsalsa208sha256` doğrulaması `backend-php/lib/auth.php` içerisinde scrypt parolalar için yazılmıştır, ancak `libsodium` eklentisi bulunmayan PHP sunucularında parola doğrulamaları `false` döner.
- `dostluk_session` çerez adları uyumludur ancak PHP tarafında yetki/RBAC kontrolleri (`lib/authorization.php`) henüz tüm rotalarda fail-closed olarak uygulanmamıştır.

---

## 8. Önceliklendirilmiş Uygulama Planı
1. **Adım 1:** `backend-php/config/database.php` ve PHP kütüphanelerindeki PDO vs LibSQL `fetchArray()` sürücü/metot uyuşmazlığının giderilmesi (PDO'ya uygun `fetchAll(PDO::FETCH_ASSOC)` kullanımı).
2. **Adım 2:** `backend-php/public/index.php` üzerindeki eksik 5 route kaydının dizine eklenmesi.
3. **Adım 3:** Öncelikli Araştırma (`questions`, `observations`, `measurements`, `reflections`) PHP route dosyalarının yazılması.
4. **Adım 4:** Öncelikli Yönetim (`users`, `schools`, `groups`, `export`) PHP route dosyalarının yazılması.

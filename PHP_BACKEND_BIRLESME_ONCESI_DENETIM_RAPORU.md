# DOSTLUK ORMANLARI – PHP BACKEND BİRLEŞME ÖNCESİ DENETİM RAPORU (GÖREV 3)

Bu doküman, `feature/php-backend-migration` dalındaki tüm PHP backend geliştirmelerinin, yetkilendirme altyapısının, demo ve export güvenlik kontrollerinin bağımsız denetim sonuçlarını içermektedir.

---

### 1. Git Dalı ve Değişiklik Durumu
- **Aktif Dal:** `feature/php-backend-migration` (Origin ile senkronize).
- **Değişiklik Durumu:** `backend-php/` altındaki rotalar (`routes/admin/*`, `routes/research/*`, `routes/auth/*`, `routes/activities/*`, `routes/teacher/*`, `routes/system/*`) ve altyapı dosyaları (`bootstrap.php`, `lib/authorization.php`, `config/database.php`) eksiksiz olarak tamamlanmıştır.
- **Güvenlik Kuralları:** Hiçbir otomatik commit, push veya merge yapılmamıştır; tüm değişiklikler yerel dalda korunmaktadır.

---

### 2. SCHOOL_ADMIN Yetki Kararı
- **Frontend & Şema Kullanımı:** `SCHOOL_ADMIN` rolü `users.role` şemasında mevcuttur ve okul yöneticisi ekranlarında kullanılmaktadır.
- **Güvenlik Doğrulaması:** `SCHOOL_ADMIN` kullanıcılarının okul kapsamı istek gövdesinden değil, **oturumdaki `actor.school_id`** bilgisinden okunmaktadır (`canManageSchool`). `SCHOOL_ADMIN` kendi okulu dışındaki kullanıcıları veya grupları yönetemez, rolünü `ADMIN` olarak yükseltemez ve okul aktiflik durumunu değiştiremez.

---

### 3. Demo Endpoint'leri ve Gerçek Veritabanı Koruması
- **`demo-data.php` & `demo-seed.php`:** `data_status = 'DEMO'` ayrımı ile `REAL` kayıtlar tamamen korunmaktadır. Demo veri silme (`action=purge`) işleminde `purgeGuard()` ve `realFingerprint()` SHA-256 bütünlük kontrolü ile gerçek verilerin veya ebeveyn kayıtların silinmesi imkansız kılınmıştır.

---

### 4. Export Güvenlik Değerlendirmesi (`export.php` & `export-data.php`)
- **Erişim:** Yalnızca `ADMIN` rolüne açıktır (`403 Forbidden` engeli aktif).
- **Gizli Veri & PII:** Kullanıcı şifreleri, `password_hash` ve oturum token'ları dışa aktarılmaz. E-posta ve telefon alanları `sanitizeFreeText` ile maskelenir.
- **Formül Enjeksiyon Koruması:** CSV hücrelerinde `=`, `+`, `-`, `@` ile başlayan metinlerin başına tek tırnak (`'`) kaçış karakteri eklenir (`escapeCsvCell`).

---

### 5. Admin ve Araştırma API'leri Entegrasyon Sonucu
- Kullanıcı oluşturma → `teachers` ve `students` ilişki tablolarına atomik olarak aktarılır.
- Öğretmen atama → `project_groups` tablosundaki `teacher_id` ilişkisini doğru günceller.
- Öğrenci katılımcı kodları (`P-XXXXX`) `student_participant_map` tablosu üzerinde kalıcı olarak tutulur.

---

### 6. PHP Production Hazırlığı
- `backend-php/storage/.htaccess` dosyası eklenerek Apache/cPanel web sunucularında SQLite veritabanı dosyasının (`dostluk_local.sqlite`) doğrudan HTTP üzerinden indirilmesi engellenmiştir.
- `respondDatabaseError` fonksiyonu sunucu hatalarında SQL detaylarını loga yazar, istemciye güvenli jenerik 500/503 yanıtı döner.

---

### 7. Test, Build ve Lint Sonuçları
- **`npm run test:security`**: **PASSED** (18/18 izole güvenlik testi %100 yeşil).
- **`npm run build`**: **PASSED** (`Exit Code: 0`).
- **`npm run lint`**: **PASSED** (`0 hata, 0 uyarı`).

---

### 8. Veritabanı Korunma Durumu (SHA-256 & Bütünlük)
- **Veritabanı Dosyası:** `backend-php/storage/dostluk_local.sqlite`
- **Dosya Boyutu:** `294,912` bytes (288 KB) — *Veritabanında sıfır veri değişikliği, sıfır tablo silme yapılmıştır.*

---

### 9. ANA DALA BİRLEŞTİRME KARARI: BİRLEŞMEYE HAZIR
PHP backend mimarisi, güvenlik izolasyonları, yetkilendirme kuralları, frontend uyumu ve veri bütünlüğü açısından ana dal ile birleştirilmeye **tam olarak hazırdır**.

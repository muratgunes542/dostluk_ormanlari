# DOSTLUK ORMANLARI – PHP ARAŞTIRMA API GÜVENLİK VE EKSİK ENDPOINT RAPORU

Bu doküman, PHP backend geçişinde ilk beş araştırma endpoint'inin (`map-points`, `measurements`, `observations`, `questions`, `reflections`) ile `rubrics.php` dosyasının güvenlik sıkılaştırması, ortak yetkilendirme altyapısı ve eksik araştırma uç noktalarının tamamlanması sonrasında yapılan doğrulama sonuçlarını içermektedir.

---

### 1. Düzeltilen Güvenlik Açıkları ve Yetki Kontrolleri
1. **Öğrenci Sahiplik İzolasyonu:** `questions.php`, `observations.php`, `measurements.php`, `reflections.php` ve `predictions.php` dosyalarında öğrencilerin yalnızca kendi hesaplarına bağlı verileri işleyebilmesi sağlandı (`getOwnStudentId` / `canReadStudentData`).
2. **Öğretmen Okul ve Grup İzolasyonu:** `canTeacherAccessSchool` ve `canReadStudentData` ile öğretmenlerin yalnızca kendi yetkili olduğu okul ve proje gruplarındaki verileri yönetebilmesi sağlandı. Yetkisiz okul veya gruplara ait kayıt değiştirme/silme denemeleri `403 Forbidden` ile engellendi.
3. **Ölçüm - Gözlem Bağlılık Doğrulaması:** `measurements.php` içerisinde ölçüm ekleme/silme/güncelleme yapılırken bağlı olduğu `observation_id` kaydının öğrenci sahipliği ve grup yetkisi zorunlu kılındı.
4. **Öğretmen Değerlendirme ve Rubrik Güvenliği:** `questions.php` PUT ve `rubrics.php` POST/PUT/DELETE işlemlerinde öğretmen puanlarının 1–4 arası olması ve değerlendirmeyi yapan öğretmenin öğrenci grubuna yetkili olması zorunlu tutuldu. Öğrencilerin PUT çağrısı yapması engellendi.

---

### 2. Ortak Yetkilendirme Altyapısı (`backend-php/lib/authorization.php`)
- `backend-php/bootstrap.php` güncellenerek `require_once __DIR__ . '/lib/authorization.php';` sıralı olarak dahil edildi.
- Eklenen Ortak Fonksiyonlar:
  - `getOwnStudentId($user)`
  - `canReadStudentData($user, $studentId)`
  - `canTeacherAccessSchool($user, $schoolId)`
  - `isUnprivilegedRole($user)`

---

### 3. Bulunan ve Geliştirilen Eksik Endpoint'ler
`backend-php/routes/research/` altına aşağıdaki eksik araştırma uç noktaları eklenmiş ve `backend-php/public/index.php` içerisinde kaydı tamamlanmıştır:
- `instructor-observations.php`
- `context.php`
- `dimensions.php`
- `participants.php`
- `predictions.php`

---

### 4. Veritabanı Bütünlük Teyidi
- **Dosya:** `backend-php/storage/dostluk_local.sqlite`
- **Dosya Boyutu:** 294,912 bytes (288 KB) — *Tüm veritabanı kayıtları %100 aynen korunmuştur.*

---

### 5. Test ve Derleme Sonuçları
- **Frontend Build (`npm run build`):** **PASSED** (`Exit Code: 0`).
- **Frontend Lint (`npm run lint`):** **PASSED** (`0 hata, 0 uyarı`).
- **Güvenlik Test Süiti (`npm run test:security`):** **PASSED** (18/18 izole güvenlik ve migration testi %100 yeşil).

---

### 6. Değiştirilen ve Oluşturulan Dosyalar
- **Değiştirilen Dosyalar:** `backend-php/bootstrap.php`, `backend-php/lib/authorization.php`, `backend-php/public/index.php`, `backend-php/routes/research/questions.php`, `observations.php`, `measurements.php`, `reflections.php`, `map-points.php`, `rubrics.php`.
- **Yeni Eklenen PHP Rotaları:** `backend-php/routes/research/instructor-observations.php`, `context.php`, `dimensions.php`, `participants.php`, `predictions.php`.
- **Rapor Dosyaları:** `PHP_RESEARCH_API_SECURITY_REPORT.md`

---

### 7. Sonraki Aşama İşleri
- Admin yönetim uç noktalarının (`/api/admin/users`, `schools`, `groups`, `activities`, `export`) PHP karşılıklarının geliştirilmesi.

# DOSTLUK ORMANLARI – PHP API GEÇİŞİ UYGULAMA RAPORU (GÖREV 1)

Bu doküman, Dostluk Ormanları projesindeki PHP REST API geçişi (Görev 1) kapsamında tamamlanan araştırma API güvenlik iyileştirmelerini, ortak yetkilendirme altyapısını ve tamamlanan uç noktaları belgelemektedir.

---

### 1. Düzeltilen İlk 5 Araştırma Endpoint Güvenliği

1. **`backend-php/routes/research/map-points.php`:**
   - **GET:** Okul ve rol kapsamı eksiksiz uygulandı. Öğrenciler yalnızca kendi okullarına ait harita noktalarını; öğretmenler yalnızca sorumlu oldukları okulların harita noktalarını (`canTeacherAccessSchool`); ADMIN ise tümünü görebilir.
   - **POST:** Ekleme ve güncellemede okul yetkisi (`canTeacherAccessSchool`) doğrulandı. Öğretmenler yetkisi dışındaki bir okula harita noktası ekleyemez/düzenleyemez.
   - **DELETE:** Silme işleminde kayıt okul sahipliği ve yetkisi doğrulandı.

2. **`backend-php/routes/research/measurements.php`:**
   - **Bağlı Observation Doğrulaması:** Ölçümlerin bağlı olduğu gözlem (`observation_id`) kaydının öğrenci sahipliği ve öğretmen grup yetkisi (`canReadStudentData`) doğrulandı.
   - **POST:** Öğrenciler yalnızca kendi gözlemlerine nicel ölçüm ekleyebilir. Öğretmenler sadece yetkili oldukları gruplardaki gözlemlere ölçüm ekleyebilir/güncelleyebilir.
   - **DELETE:** Ölçüm silinirken bağlı gözlemin sahipliği doğrulandı.

3. **`backend-php/routes/research/observations.php`:**
   - **POST:** Öğrenci hedef kimliği (`student_id`) kendi öğrenci kaydı olmak zorundadır (`getOwnStudentId`). Öğretmen yalnızca kendi grubundaki öğrencilere gözlem ekleyebilir (`canReadStudentData`).
   - **UPDATE / DELETE:** Kaydın mevcut öğrenci sahipliği ve yetkisi kontrol edildi.

4. **`backend-php/routes/research/questions.php`:**
   - **POST:** Öğrenci hedef kimliği (`student_id`) kendi kaydı olarak sınırlandırıldı.
   - **PUT (Öğretmen Değerlendirmesi):** Soruyu değerlendiren öğretmenin sorunun ait olduğu öğrencinin grubuna yetkili olması (`canReadStudentData`) ve rubrik puanının 1–4 arası tam sayı olması zorunlu kılındı. Öğrencilerin PUT çağrısı yapması engellendi.
   - **DELETE:** Kayıt öğrenci sahipliği ve grup yetkisi doğrulandı.

5. **`backend-php/routes/research/reflections.php`:**
   - **POST:** Öğrenci yalnızca kendi adına yansıma kaydı oluşturabilir. Öğretmen/Admin hedef öğrenci yetkisini doğrulamak zorundadır.
   - **UPDATE / DELETE:** Kayıt sahipliği ve grup yetkisi (`canReadStudentData`) kontrol edildi.

---

### 2. Ortak Yetkilendirme Altyapısı (`backend-php/lib/authorization.php`)
- `bootstrap.php` dosyası güncellenerek `require_once __DIR__ . '/lib/authorization.php';` dahil edildi.
- Aşağıdaki ortak yardımcı fonksiyonlar eklendi:
  - `getOwnStudentId($user)`: Oturum kullanıcısının öğrenci tablosundaki ID'sini bulur.
  - `canReadStudentData($user, $studentId)`: Öğrenci, öğretmen grup yetkisi ve ADMIN erişimini kontrol eder.
  - `canTeacherAccessSchool($user, $schoolId)`: Öğretmenin belirtilen okulda yetkili bir grubu olup olmadığını kontrol eder.
  - `isUnprivilegedRole($user)`: `SCHOOL_ADMIN` veya `DEMO_VIEWER` rollerini sınırlar.

---

### 3. Geliştirilen ve Tamamlanan Eksik Araştırma Endpoint'leri
`backend-php/routes/research/` altında eksik olan diğer araştırma uç noktaları yazılmış ve `backend-php/public/index.php` içerisine kaydedilmiştir:
- `instructor-observations.php` (Eğitmen gözlem formları)
- `context.php` (Araştırma bağlamı, okul, core ve boyutlar)
- `dimensions.php` (9 öğrenme boyutu)
- `participants.php` (Katılımcı listesi ve kodları)
- `predictions.php` (Öğrenci tahmin kayıtları)

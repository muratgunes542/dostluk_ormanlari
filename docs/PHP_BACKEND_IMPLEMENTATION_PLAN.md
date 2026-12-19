# PHP Backend Geliştirme ve Geçiş Planı (Aşama 1.2 Karar Raporu)

Bu doküman, Aşama 1 ve 1.1 envanter/matris raporları temel alınarak PHP backend geçişinde alınması gereken mimari kararları, geliştirme sırasını ve ilk modül seçimini içermektedir.

---

### 1. API Geçiş Özeti (62 HTTP Metot Kombinasyonu Dağılımı)
- **TAMAM:** 14 (Health, demo-status, auth login/logout/me/session, activities catalog/plans, teacher groups/students)
- **KISMİ:** 0
- **EKSİK:** 48 (Tüm araştırma ve yönetim/admin endpointleri)
- **RİSKLİ:** 0
- **BELİRSİZ:** 0

---

### 2. Veritabanı Kararı
- **Node Veritabanı Motoru:** SQLite (Yerel dosyalar) ve Turso Cloud (libSQL üzerinden WebSocket/HTTP).
- **PHP Veritabanı Motoru:** `Darkterminal\TursoHttp\LibSQL` kütüphanesi ile Turso Cloud HTTP API.
- **Production Veritabanı:** Turso Cloud libSQL veritabanı.
- **Önerilen Bağlantı Yöntemi:** Mevcut SQLite/Turso yapısını bozmamak adına PHP tarafında `libSQL HTTP API` (`Darkterminal\TursoHttp\LibSQL`) veya libSQL PDO adaptörü kullanılarak doğrudan Turso'ya bağlanılması. MySQL/MariaDB zorunlu değildir.

---

### 3. Kimlik Doğrulama
- Node.js tarafında `crypto.scryptSync` ile üretilen `salt:hash` parolalar, PHP tarafında `sodium_crypto_pwhash_scryptsalsa208sha256` ile tam uyumlu şekilde doğrulanmaktadır (`lib/auth.php`).
- Oturum çerezleri (`dostluk_session`) ve 24 saatlik süre her iki dilde de ortak oturum tablosu (`sessions`) üzerinden yönetilmektedir.

---

### 4. Hosting Mimarisi
- **Frontend (React/Vite):** Vercel veya Netlify üzerinde static site olarak barındırılabilir.
- **Backend (PHP):** Netlify ve Vercel doğrudan yerel PHP çalıştırmadığından, PHP API'lerin ayrı bir PHP hosting ortamında (VPS, cPanel, vb.) barındırılması ve frontend'in API isteklerini bu sunucuya yönlendirmesi gerekmektedir.

---

### 5. Geliştirme Sırası (Önceliklendirme)
1. **Modül 1 (Öncelikli):** Araştırma Veri Toplama Uç Noktaları (`questions`, `observations`, `measurements`, `reflections`) — Öğrenci akışının temelini oluşturur.
2. **Modül 2:** Rubrik ve Değerlendirme Uç Noktaları (`rubrics`, `instructor-observations`, `map-points`) — Öğretmen değerlendirmeleri için gereklidir.
3. **Modül 3:** Yönetim ve Admin Uç Noktaları (`users`, `schools`, `groups`, `activities`, `export`) — Sistem yöneticisi kontrolü içindir.

---

### 6. İlk Geliştirme Modülü ve Gerekçesi
- **İlk Modül:** Araştırma Soruları ve Gözlem Modülü (`routes/research/questions.php` ve `observations.php`).
- **Gerekçe:** Öğrencilerin günlük araştırma akışını (`DayResearchFlow`) ve veri girişini tamamlayabilmesi için en kritik işlev kümesidir.

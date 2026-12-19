# DOSTLUK ORMANLARI – PHP API ENDPOINT ENVANTERİ (GÖREV 1 GÜNCEL)

Bu envanter, `backend-php/public/index.php` ve `backend-php/routes/` altında tam güvenlik ve yetki kontrolleri uygulanarak kaydı yapılan tüm PHP API uç noktalarını listelemektedir.

---

### Aktif ve Güvenlik İyileştirmesi Yapılmış PHP Uç Noktaları

| HTTP Metodu | Endpoint Rotaları | PHP Dosya Konumu | Yetki / Kapsam | Güvenlik / Sahiplik Kontrolü |
|---|---|---|---|---|
| `GET` | `/api/health` | `routes/system/health.php` | Açık | PDO SQLite bağlantısı ve tablo/versiyon kontrolü |
| `GET` | `/api/demo-status` | `routes/system/demo-status.php` | Açık | DEMO ortamı görünürlük durumu |
| `POST` | `/api/auth/login` | `routes/auth/login.php` | Açık | Sodium `scrypt` hash ve `dostluk_session` oturum başlatma |
| `POST` | `/api/auth/logout` | `routes/auth/logout.php` | Oturum Gerekli | Oturum kapatma ve çerez silme |
| `GET` | `/api/auth/session`, `/api/auth/me` | `routes/auth/session.php` | Oturum Gerekli | Aktif kullanıcı ve rol bilgisi getirme |
| `GET` | `/api/activities/catalog` | `routes/activities/catalog.php` | Oturum Gerekli | TÜBİTAK 4004 Etkinlik kataloğu ve adımları listeleme |
| `GET/POST/PUT` | `/api/activities/plans` | `routes/activities/plans.php` | Öğretmen / Admin | Etkinlik planları oluşturma, çakışma ve güncelleme |
| `GET` | `/api/teacher/groups` | `routes/teacher/groups.php` | Öğretmen | Öğretmenin sorumlu olduğu proje gruplarını getirme |
| `GET` | `/api/teacher/students` | `routes/teacher/students.php` | Öğretmen | Öğretmenin gruplarındaki öğrencileri getirme |
| `GET/POST/PUT/DELETE` | `/api/research/questions` | `routes/research/questions.php` | Sahiplik / RBAC | Soru ekleme (öğrenci kendi adına), öğretmen değerlendirme ve grup yetki kontrolü |
| `GET/POST/DELETE` | `/api/research/observations` | `routes/research/observations.php` | Sahiplik / RBAC | Saha gözlemleri, öğrenci sahipliği ve grup yetki kontrolü |
| `GET/POST/DELETE` | `/api/research/measurements` | `routes/research/measurements.php` | Sahiplik / RBAC | Gözleme bağlı nicel ölçüm kayıtları ve observation sahiplik doğrulaması |
| `GET/POST/DELETE` | `/api/research/reflections` | `routes/research/reflections.php` | Sahiplik / RBAC | Öğrenci günlük yansıma kayıtları ve sahiplik doğrulaması |
| `GET/POST/PUT/DELETE` | `/api/research/rubrics` | `routes/research/rubrics.php` | Öğretmen / Admin | 9 öğrenme boyutu rubrik puanlaması ve okul izolasyonu |
| `GET/POST/DELETE` | `/api/research/map-points` | `routes/research/map-points.php` | Okul Kapsamı / RBAC | Harita istasyon pinleri, katmanlar ve okul yetki doğrulaması |
| `GET/POST/DELETE` | `/api/research/instructor-observations` | `routes/research/instructor-observations.php` | Öğretmen / Admin | Eğitmen gözlem formları ve öğrenci grup yetki doğrulaması |
| `GET` | `/api/research/context` | `routes/research/context.php` | Oturum Gerekli | Okul, çekirdek (core) ve öğrenme boyutları bağlamı |
| `GET` | `/api/research/dimensions` | `routes/research/dimensions.php` | Oturum Gerekli | 9 öğrenme boyutu |
| `GET` | `/api/research/participants` | `routes/research/participants.php` | Öğretmen / Admin | Katılımcı kodları listesi |
| `GET/POST` | `/api/research/predictions` | `routes/research/predictions.php` | Sahiplik / RBAC | Öğrenci tahmin kayıtları ve grup yetkisi |

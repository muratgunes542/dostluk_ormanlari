# Production’a Geçiş Kontrol Listesi

Durum 14 Aralık 2026 tarihli salt okunur incelemedir. Henüz production onayı verilmemiştir.

## Blokerler

- [ ] `api/admin/export.ts` içindeki reflections, rubric ve ilişki sorgularının REAL kayıtlarla sınırlı olduğunu düzeltme sonrası kanıtla. DEMO satırlarının gerçek export’a karışması şu an mümkün.
- [ ] İzole geçici DB’de `npm run test:security` çalıştır; tüm 17 testin sonuçlarını kaydet. Bu aşamada genel DB yazma yasağı nedeniyle çalıştırılmadı.
- [ ] Auth, role matrix, okul/grup izolasyonu, research CRUD, idempotency, demo visibility ve export için otomatik HTTP entegrasyon testlerini geçir.
- [ ] Gerçek Vercel Preview build ve serverless route paketlemesini test et. Sadece `npm run build` Vercel function paketlemesini kanıtlamaz.
- [ ] Production’a ait `TURSO_DATABASE_URL` ve gerekli erişim token’ının Vercel ortamında doğru kapsamda tanımlandığını, hiçbir değerini rapora/çıktıya dökmeden doğrula.

## Güvenlik ve hesaplar

- [ ] Admin ve öğretmen girişini güvenli test hesaplarıyla doğrula; gerçek kullanıcı şifresi isteme/kaydetme.
- [ ] Login/logout, session yenileme/süresi dolma, geçersiz cookie, HttpOnly, SameSite ve Secure davranışını test et.
- [ ] ADMIN, SCHOOL_ADMIN, TEACHER, STUDENT ve DEMO_VIEWER için 401/403 ve okul/grup kapsam senaryolarını doğrula.
- [ ] Session kontrollerindeki silme yan etkisini hesaba katarak üretim hesaplarında deneme yapma; Preview test DB kullan.
- [ ] CSV formula injection, PII maskesi, participant code ve okul anonimleştirmesini çıktının kendisi üzerinde kontrol et.

## DB ve migration

- [ ] Production migration planı, sıralı uygulanma ve rollback/yedek prosedürü ayrıca onaylansın.
- [ ] Doğrulama anındaki yerel durum: `local.db` ve yedeği 001; `demo-preview.db` 001–005. Bu aşamada migration çalıştırılmadı.
- [ ] Preview DB ile production DB bağlantı ayarlarını birbirinden ayır; deployment loglarında URL/token göstermediğini doğrula.
- [ ] Şema uyumluluğunu yalnızca Preview DB’de test et; mevcut yerel/production kayıtları test hedefi yapma.

## Operasyon ve performans

- [ ] Vercel Preview’da health endpoint’i, auth, admin, research ve export route’larını kontrol et.
- [ ] Production domain ve cookie Secure/SameSite davranışını HTTPS üzerinden doğrula.
- [ ] Minified JS bundle uyarısını (1,005.52 kB) değerlendir; açılış süresi ve chunk planını ölç.
- [ ] Lint’in 15 uyarısını gözden geçir (0 hata).
- [ ] Deployment sonrası health check, hata logları ve Turso bağlantısını gözlemleme planı oluştur.

## Çevre değişkenleri

Kaynak kodun production bağlantısı için `TURSO_DATABASE_URL` beklediği, libSQL erişimi için `TURSO_AUTH_TOKEN` okuyabildiği; demo seed/purge işlemlerinin ayrıca açık izin değişkenleri gerektirdiği doğrulandı. Bu çalışma ortamında `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `NODE_ENV`, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` tanımlı değildi. Hiçbir değer raporlanmadı. Production gereksinimlerinin Vercel’de varlığı doğrulanmadı.

## Geçiş kararı

**Şu an canlıya geçişe hazır değil.** Önce export REAL filtresi riski ele alınmalı, sonra izole DB/API testleri ve Vercel Preview kabul testleri tamamlanmalı. Production deployment, migration veya production DB bağlantısı bu aşamada başlatılmadı.

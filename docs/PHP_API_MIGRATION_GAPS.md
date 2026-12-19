# PHP API Migration Gaps (Aşama 1.1 Güncellenmiş Eksikler Listesi)

Bu doküman, PHP backend geçişinde tamamlanan ve henüz eksik olan modüllerin güncellenmiş analizini içermektedir.

---

## 1. Tamamlanan Modüller (TAMAM - 10 Endpoint)
- Sağlık ve Sistem (`/api/health`, `/api/demo-status`)
- Kimlik Doğrulama (`/api/auth/login`, `/api/auth/logout`, `/api/auth/session`)
- Etkinlikler (`/api/activities/catalog`, `/api/activities/plans`)
- Öğretmen Verileri (`/api/teacher/groups`, `/api/teacher/students`)

## 2. Eksik Modüller (EKSİK - 26+ Endpoint)
- Tüm Araştırma Modülleri (`/api/research/*`: questions, observations, measurements, reflections, rubrics, map-points, instructor-observations, predictions, context, dimensions, participants).
- Tüm Yönetim Modülleri (`/api/admin/*`: users, schools, groups, activities, export, export-data, demo-audit, demo-data, demo-seed).

## 3. Soru Yanıtı:
**Mevcut PHP backend, ön yüzün herhangi bir bölümünü Node API'den bağımsız olarak çalıştırabilecek olgunlukta mı? Eğer evetse hangi işlevler, hangi koşullarda?**
- **Cevap:** Evet; ön yüzün giriş (login), oturum yönetimi (session/logout), sağlık kontrolü (health), etkinlik kataloğu, etkinlik takvimi/planlaması ve öğretmen kendi grubu/öğrenci listeleme işlevleri PHP backend üzerinde (`Darkterminal\TursoHttp\LibSQL` ve scrypt auth kütüphanesi desteğiyle) çalışabilecek olgunluktadır. Ancak araştırma verileri (öğrenci gözlem, soru, ölçüm, rubrik) ve yönetim paneli modülleri henüz PHP'ye aktarılmadığı için ön yüzün tamamı Node API'den bağımsız olarak çalışamaz.

---

## 4. Aşama 1.1 Sonrası Mimari ve Test Doğrulama Notları

1. **Test Dosyalarının Kaynak Eşleşmesi:** Tüm test dosyaları (`src/server/test*.ts`) handler'ları güncel `../../server-routes/...` konumundan import etmektedir.
2. **18 Güvenlik Testi Kapsamı:** `testApi`, `testLoginApi`, `testLegacySchemaLogin`, `testSeedAdminRequiresPassword`, `testExportSecurity`, `testPhase91Api`, `testPhase93DataStatus`, `testPhase94Session`, `testPhase95Idempotency`, `testPhase97RubricSecurity`, `testPhase98IntegratedSecurity`, `testPhase8SecurityCompletion`, `testDb`, `testMigrationBackfill`, `testPhase101Management`, `testDemoCleanup`, `testDemoSeed`, `testDemoVisibility` testleri; RBAC izolasyonu, PII anonimleştirme, oturum güvenliği, idempotency, rubrik puan doğrulaması, demo temizleme/gizleme ve yönetim yetkilerini kapsamaktadır.
3. **PHP Backend Durumu:** 18 güvenlik testi tamamen TypeScript/Node.js (`server-routes/`) altyapısını test etmektedir; PHP kodları bu test süitinde çalıştırılmamaktadır.
4. **Test Çalıştırma Yöntemi:** Testler gerçek HTTP sunucusu başlatmaz; handler fonksiyonlarını mock `req`/`res` nesneleriyle ve izole geçici SQLite/libSQL veritabanlarıyla doğrudan çalıştıran güçlü entegrasyon/birim testleridir.
5. **Build ve Lint Tutarlılığı:** `npm run build` (Exit Code 0), `npm run lint` (0 hata, 0 uyarı) ve `npm run test:security` (18/18 PASSED) çalışma ağacıyla tam uyumludur.

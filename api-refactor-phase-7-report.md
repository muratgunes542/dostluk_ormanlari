# Dostluk Ormanları — Aşama 7 Güvenlik Test Raporu

Tarih: 14 Aralık 2026

## Test izolasyonu

İncelenen test altyapısı: `package.json`, `src/server/testSuite.ts`, `src/server/testExportSecurity.ts`, `src/server/migrate.ts`, `src/lib/db.ts`, `src/server/auth.ts` ve suite’te listelenen 17 test dosyası.

`testSuite.ts` geçici test klasörünü proje kökünde oluşturuyor ve çocuk süreçlerine mevcut ortamı kopyalıyor. Aşama 7 için aynı test dosyaları tek tek çağrıldı; her testin ana DB’si sistem temp altında ayrı `case-XX-<test>.db` dosyasına yönlendirildi. Testlerin kendi oluşturduğu DB dizinleri de `TEMP`/`TMP` olarak verilmiş sistem temp altındaydı. Bu nedenle testler birbirinden yalıtıldı.

Sistem temp yolundaki sandbox `#` karakteri ham `file:` bağlantılarında URI parçası hatasına neden oluyordu. `subst` ve junction alternatifleri sandbox tarafından reddedildi. Bu dokuz test için yalnızca geçici, yan yana duran test kaynak kopyalarında DB URI’si `pathToFileURL(...).href` ile güvenli biçimde kodlandı; test mantığı değiştirilmedi. Kopyalar çalıştırma sonunda silindi. `testSuite.ts` dosyası değiştirilmedi.

Test öncesi kontrol:

- Test DB kökü `%TEMP%\dostluk-ormanlari-security-test-<benzersiz-id>\` altında oluşturuldu.
- `TURSO_DATABASE_URL` her çalıştırmada `file:///…` yerel SQLite dosya URI’siydi.
- `PRAGMA database_list` çıktısı yerel temp dosyasını gösterdi.
- `TURSO_AUTH_TOKEN` süreç ortamından kaldırıldı; production, Vercel ve demo-seed/purge değişkenleri temizlendi. Yalnızca testlerin kullandığı `NODE_ENV=test` ve test fixture admin parolası verildi.
- Her test için ayrı DB dosyası kullanıldı. Migration’lar yalnızca bu dosyalarda çalıştı.
- Test kökü, loglar, DB’ler ve geçici URI uyarlama kaynakları test sonunda kaldırıldı.

## 17 test — beklenen ve gerçek sonuç

| Test | Beklenen davranış | Gerçek sonuç |
|---|---|---|
| `testApi` | Öğrenci kimliği taklidi reddi, fail-closed statü ve öğretmen okul kapsamı; ADMIN fixture girişi | **PASSED** — exit 0 |
| `testLoginApi` | Hatalı parola 401; admin login, HttpOnly cookie ve session doğrulaması | **PASSED** — exit 0 |
| `testLegacySchemaLogin` | 001 dönemi şemasında migration 003 olmadan login/session uyumu | **PASSED** — exit 0 |
| `testSeedAdminRequiresPassword` | Açık parola ayarı olmadan ADMIN seed reddi | **PASSED** — exit 0 |
| `testExportSecurity` | Yetkisiz export 401; anonimleştirme, REAL/DEMO ayrımı, PII ve CSV başlık/formül güvenliği | **PASSED** — exit 0 |
| `testPhase91Api` | API kimlik/öğrenci ve öğretmen kapsam izolasyonu | **PASSED** — exit 0 |
| `testPhase93DataStatus` | REAL/DEMO statüsünün güvenli sunucu tarafı atanması | **PASSED** — exit 0 |
| `testPhase94Session` | Geçerli/geçersiz/süresi dolmuş session ve logout davranışı | **PASSED** — exit 0 |
| `testPhase95Idempotency` | Tekrar, çakışma ve başarısız isteklerde idempotency | **PASSED** — exit 0 |
| `testPhase97RubricSecurity` | Yetkisiz 401/403, skor sınırları, öğretmen yetkisi ve okul izolasyonu | **PASSED** — exit 0 |
| `testPhase98IntegratedSecurity` | Araştırma/rubrik bütünlüğü, auth 401 ve export anonimleştirme | **PASSED** — exit 0 |
| `testDb` | Migration tekrar çalıştırma, kayıt ve foreign key kısıtı | **PASSED** — exit 0 |
| `testMigrationBackfill` | Eski REAL rubric/reflection kayıtlarının 002/003 backfill ile korunması | **PASSED** — exit 0 |
| `testPhase101Management` | ADMIN/SCHOOL_ADMIN/TEACHER sınırları, planlama ve REAL export | **PASSED** — exit 0 |
| `testDemoCleanup` | Önizleme, gizleme, tekrar onayı, DEMO temizliği ve REAL/ADMIN korunması | **PASSED** — exit 0 |
| `testDemoSeed` | DEMO seed idempotency, REAL/ADMIN hesabı koruması ve production guard | **PASSED** — exit 0 |
| `testDemoVisibility` | Gizle/göster, doğrudan ID/API görünürlüğü, login ve REAL-only export | **PASSED** — exit 0 |

**Son çalıştırma sonucu: 17/17 PASSED.** İlk deneme çalıştırıcının testlerin beklediği `Admin123+` fixture parolası yerine farklı geçici parola vermesi nedeniyle ilk iki testi başarısız gösterdi. Beklenti değiştirilmedi; suite’te tanımlı fixture değeriyle tam paket yeniden çalıştırıldı ve 17 test geçti.

## Ek CSV formül ve kontrol karakteri testi

`testExportSecurity.ts` içindeki ana handler testine aşağıdaki hücre değerleri eklendi ve çıktıda apostrof koruması doğrulandı:

- `=`, `+`, `-`, `@` ile başlayan formül metinleri.
- Boşluklardan sonra formül başlayan metin.
- Tab ile başlayan formül metni.
- ASCII kontrol karakteri (`U+0001`) ile başlayan formül metni.

Kontrol, CSV kolon yapısını değiştirmeden geçti. PII maskeleme, P-XXXXX katılımcı kodu, S01 okul kodu ve Aşama 6 REAL/DEMO senaryoları da aynı testte geçti.

## Migration ve kapsama sınırları

Çoğu test DB’sinde `001_initial_schema`, `002_rubric_data_status`, `003_management_and_scheduling`, `004_demo_environment` ve `005_demo_purge_previews` sırasıyla uygulandı. `testLegacySchemaLogin` özellikle eski 001 dönemi şemasını migration’sız sınar. `testMigrationBackfill` 001 döneminden başlayıp sonraki migration’ları izole DB’de uygular.

Mevcut suite rol, login/session, okul/grup kapsamı, öğrenci kimliği, statü, idempotency, rubric, export ve DEMO akışlarının önemli kısımlarını kapsıyor. Ancak bütün endpoint × rol kombinasyonlarını, her research endpointinde her öğrenci sahipliği varyasyonunu veya canlı Turso/Vercel davranışını kapsayan ayrı testler yoktur. Production/Turso testi bu aşamada özellikle yapılmadı.

## Build, lint ve diff

- `npm run build`: **PASSED**. 1,005.52 kB minified JavaScript chunk için boyut uyarısı verdi.
- `npm run lint`: **PASSED**, 0 hata; 15 mevcut unused import/variable/parameter uyarısı.
- `git diff --check`: **PASSED**, boşluk hatası yok.

## DB ve deployment doğrulaması

`local.db`, `demo-preview.db` ve `local.db.backup-2026-12-14` için test öncesi/sonrası dosya boyutu ve yazılma zamanı aynı kaldı:

| Dosya | Boyut | Son yazılma zamanı |
|---|---:|---|
| `local.db` | 237,568 bayt | 14.12.2026 10:09:39 |
| `demo-preview.db` | 311,296 bayt | 14.12.2026 12:36:35 |
| `local.db.backup-2026-12-14` | 237,568 bayt | 14.12.2026 11:53:05 |

Test süreçlerinde bu üç dosya hedef olarak kullanılmadı; mevcut DB’lere migration uygulanmadı. Bir checksum denemesi açık olan `demo-preview.db` dosyasını paylaşım kilidi nedeniyle okuyamadı; değişiklik kanıtı olarak öncesi/sonrası boyut ve yazılma zamanı karşılaştırıldı. Herhangi bir production/Turso bağlantısı veya Preview/Production deployment yapılmadı.

## Değiştirilen dosyalar

- `api/admin/export.ts` — kontrol karakteri ve formül başlangıçlarına karşı CSV kaçışı.
- `src/server/testExportSecurity.ts` — ek CSV hücre senaryoları.
- `api-refactor-phase-7-report.md` — bu rapor.

`testSuite.ts`, migration dosyaları, mevcut kullanıcı verileri ve production yapılandırması değiştirilmedi. Önceki aşamalardan kalan diğer Git değişiklikleri korundu.

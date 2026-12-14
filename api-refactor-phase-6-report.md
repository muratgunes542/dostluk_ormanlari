# Dostluk Ormanları — Aşama 6 Export REAL/DEMO İzolasyonu

Tarih: 14 Aralık 2026

## İncelenen dosyalar

- `api/admin/export.ts` — ana araştırma CSV export handler’ı ve bütün SQL sorguları.
- `api/admin/export-data.ts` — karşılaştırma; seçilen dataset sorgularında REAL statü filtresi var. Bu aşamada değiştirilmedi.
- `migrations/001_initial_schema.sql`, `002_rubric_data_status.sql`, `003_management_and_scheduling.sql` — ilgili tablolar, foreign key’ler ve statü kolonları.
- `src/server/testExportSecurity.ts`, `src/server/testSuite.ts` — export testi ve test hedefi/yazım davranışı.
- `src/services/exportService.ts` — CSV başlıkları, anonimleştirme ve serbest metin maskeleme.

## Şema doğrulaması

| Tablo | `data_status` | Kaynak / ilişki |
|---|---|---|
| `questions` | Var | 001; öğrenciyi FK ile referanslar. |
| `observations` | Var | 001; öğrenciyi FK ile referanslar. |
| `measurements` | Var | 001; `observation_id` FK’si var. |
| `instructor_observations` | Var | 001; öğrenciyi FK ile referanslar. |
| `map_points` | Var | 001; `school_id` FK’si var. |
| `reflections` | Var | 003 ile eklendi ve öğrenci statüsünden backfill ediliyor. |
| `rubric_scores` | 001’de yok; 002 ile eklendi | 002 mevcut öğrenci statüsünden backfill ediyor. |
| `schools` | Var | 001. |
| `students` | Var | 001; `group_id` FK’si var. |
| `project_groups` | Var | 001; `school_id` FK’si var. |

Bu nedenle statü filtresi olmayan tabloların parent/foreign key’lerini esas alma ihtiyacı yoktu: incelenen on tablonun tamamında migration zincirinde `data_status` bulunuyor. Araştırma satırlarının geçerli parent kapsamı için REAL öğrenci → REAL grup → REAL okul ilişkisi ayrıca sorguda kuruldu.

## Tespit edilen karışma senaryoları

- `reflections` ve `rubric_scores` sorguları statüsüzdü; aynı öğrencideki DEMO kayıt REAL soruya eşlenerek CSV’ye girebilirdi.
- `schools`, `students` ve `project_groups` sorguları statüsüzdü. Böylece DEMO parent kayıtları katılımcı/okul eşlemesine girebilir veya REAL etiketi taşısa da DEMO parent’a bağlı soru araştırma çıktısına katılabilirdi.
- Rubric için status kolonu 002’de, reflection için 003’te geldiği için statü filtreleri mevcut migration şemasıyla uyumludur.

## Yapılan değişiklikler

`api/admin/export.ts` içinde:

- Export edilebilir öğrenciler, yalnızca kendisi, grubu ve okulu REAL olan kayıtlarla sınırlandı.
- Soru, gözlem, ölçüm, reflection, eğitmen gözlemi ve rubrik sorguları REAL kayıtlarla ve uygun REAL öğrenci kapsamıyla sınırlandı. Ölçümler yalnızca REAL gözleme bağlıysa alınıyor.
- Harita sayısı REAL map point ve REAL okul kapsamına alındı. Okul/öğrenci/grup anonimleştirme eşlemeleri REAL parent kayıtlarından kuruluyor.
- CSV kolonları ve handler yanıt biçimi korunarak, formül başlatabilecek metin hücrelerine apostrof kaçışı eklendi. PII maskeleme, katılımcı kodu üretimi, okul kodu üretimi, rol kontrolü ve response/auth akışı değiştirilmedi.
- Var olan LEFT JOIN’ler kaldırılmadı veya INNER JOIN’e çevrilmedi.

Test fixture’larını ve kabul kontrollerini genişletmek için `src/server/testExportSecurity.ts` güncellendi. Başka API veya migration değiştirilmedi.

## Test ve komut sonuçları

- **Export güvenlik testi:** PASSED. `testExportSecurity.ts`, sistem geçici dizinindeki ayrı SQLite DB’ye yönlendirilerek çalıştırıldı; 001–005 migration’ları yalnızca bu DB’ye uygulandı. Test REAL soru+REAL reflection/rubric’i, aynı öğrencideki DEMO reflection/rubric’in dışlanmasını, yalnız DEMO parent’a bağlı REAL etiketli sorunun dışlanmasını, REAL ölçümün korunmasını, okul kodu, CSV başlıkları, PII maskeleme ve formula escape davranışını doğruladı. Geçici DB dizini test sonunda kaldırıldı.
- İlk iki test girişimi sırasıyla Windows sandbox yolunun libSQL URI’si olarak kaçışlanmaması ve yeni fixture’daki `NULL` yazım hatası nedeniyle başladıktan hemen sonra durdu. URI biçimi ve fixture düzeltildikten sonra test aynı izole DB prosedürüyle baştan çalıştırıldı ve PASSED oldu; mevcut DB’lere yönelmedi.
- **`npm run build`:** PASSED. Minified JS chunk için 1,005.52 kB uyarısı görüldü.
- **`npm run lint`:** PASSED; 0 hata, 15 mevcut unused import/variable/parameter uyarısı.
- **`git diff --check`:** PASSED; boşluk hatası yok.
- **`npm run test:security`:** Çalıştırılmadı. Tüm 17 testi çalıştırmaya gerek yoktu; seçili export testi izole DB’de çalıştı. Tam suite aynı şekilde yazımlı testler içeriyor ve bu aşamada odaklı doğrulama yeterli görüldü.

## DB ve deployment güvenliği

Production/Turso bağlantısı, migration, seed veya deployment yapılmadı. `local.db`, `demo-preview.db` ve yedek üzerinde bu aşamada okuma dışında işlem yapılmadı. Yalnızca benzersiz geçici test DB’si oluşturuldu, migration ve fixture yazımları o DB’de yapıldı ve test bitince silindi. Kullanıcı, parola, session veya araştırma kaydı mevcut DB’lerde değiştirilmedi.

## Sonuç

Ana CSV export’taki REAL/DEMO karışma yolu, araştırma satırlarının statüsü ve REAL öğrenci-grup-okul parent kapsamı birlikte doğrulanarak kapatıldı. İstenen değişiklikler hedef kapsamla sınırlı tutuldu. Bu aşamadan sonra başka aşamaya geçilmedi.

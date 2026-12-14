# Dostluk Ormanları – Araştırma Veri Toplama Modülü Uygulama Planı

Bu uygulama planı, TÜBİTAK 4004 Dostluk Ormanları projesi kapsamında geliştirilecek **Araştırma Veri Toplama Modülü** için detaylı teknik stratejiyi, mimari kararları, form tasarımlarını ve geliştirme sırasını içermektedir.

---

## 1. User Review Required & Open Questions

> [!IMPORTANT]
> **Veri Kalıcılığı ve Merkezi Toplama Kararı:**
> Mevcut mimari tamamen istemci taraflı (`localStorage` ve `React Context`) çalışmaktadır. Farklı bilgisayar ve tarayıcılarda çalışan öğrencilerin verilerinin tek bir merkezde toplanabilmesi için gelecekte bulut tabanlı bir veritabanı (Supabase / Turso) veya merkezi API katmanı gerekebilir. Ancak bu aşamada **mevcut mimari, paketler ve veritabanı şeması kesinlikle değiştirilmeyecektir**. Demo ve pilot kullanım için kullanıcıya özel `localStorage` izolasyonu ve `exportService.ts` üzerinden CSV/JSON dışa aktarımı en güvenli ve kararlı yaklaşımdır.

> [!WARNING]
> **Veri Modeli Genişletmeleri:**
> Analiz raporunda belirtildiği üzere, yeni 4 formun (özellikle Eğitmen Gözlem Formu ve detaylı Günlük Yansıtma form alanları) eksiksiz çalışabilmesi için `src/types/index.ts` dosyasına yeni küçük arayüzler (`InstructorObservation`, vb.) veya mevcut tiplere isteğe bağlı (optional) alanlar eklenmesi gerekebilir. Bu eklemeler mevcut çalışan özellikleri hiçbir şekilde bozmayacaktır.

---

## 2. 4 Formun Detaylı Tasarımı

### Form 1: Öğrenci Günlük Yansıtma Formu
- **Kullanıcı Rolü:** Öğrenci (`STUDENT`)
- **Alanlar ve Soru Türleri:**
  - `day_number` (1–5 gün seçimi / otomatik gün eşlemesi)
  - `core_id` / `activity_id` (İlgili bilimsel çekirdek)
  - `learned`: Bugün ne öğrendim? (Metin alanı)
  - `uncertain`: Neyden emin değilim? (Metin alanı)
  - `new_question`: Bu araştırmadan doğan yeni sorum (Metin alanı - Gün 2 transfer pipeline için kritik)
- **Kayıt Sıklığı:** Her etkinlik/gün sonunda 1 kez (Günlük).
- **Gerekli Veri Modeli:** `Reflection` (Genişletilmiş alanlarla).
- **Kaydetme ve Düzenleme Akışı:** `DayResearchFlow` veya adanmış `StudentReflectionPage` üzerinden doldurulur, `localStorage` ve `ScienceContext` ile saklanır.
- **Listeleme ve Filtreleme:** Öğrenci geçmişinde ve portfolyoda gün sırasına göre listelenir.
- **A4 Yazdırma Düzeni:** `window.print()` ve `@media print` kurallarıyla temiz A4 dikey/yatay çıktı formatı.

### Form 2: Doğa Gözlem ve Keşif Formu
- **Kullanıcı Rolü:** Öğrenci (`STUDENT`)
- **Alanlar ve Soru Türleri:**
  - **Nitel Gözlem Alanı:** Gözlem metni, tür adı, canlı/cansız durumu, hava durumu, mikrohabitat notları, fotoğraf URL.
  - **Nicel Ölçüm Alanı:** Değişken adı (örn. Gövde çevresi, Toprak nemi), Sayısal değer, Birim (`cm`, `m`, `%`, `°C`, `lux`), Ölçüm yöntemi/aracı.
  - **Konum / İstasyon Bilgisi:** Katman türü (`TREE`, `QUADRAT`, `SOIL`, `WATER`, `LIGHT`), maskelenmiş koord.
- **Kayıt Sıklığı:** Her öğrenci gün içinde birden fazla gözlem ve ölçüm kaydedebilir.
- **Gerekli Veri Modeli:** `Observation`, `Measurement`, `MapPoint`.
- **Kaydetme ve Düzenleme Akışı:** `AddMeasurementModal` ve `ScientificMapPage` üzerinden eklenir, güncellenir veya silinebilir.
- **Listeleme ve Filtreleme:** Gün, çekirdek ve öğrenci koduna göre filtrelenebilir tablo ve kart görünümleri.
- **A4 Yazdırma Düzeni:** Saha gözlem raporu formatında A4 çıktı desteği.

### Form 3: Eğitmen Gözlem Formu
- **Kullanıcı Rolü:** Öğretmen (`TEACHER`)
- **Alanlar ve Soru Türleri:**
  - Öğrenci seçimi (Anonim kod veya görünen ad)
  - Etkinlik günü (1–5) ve Çekirdek alanı
  - Saha katılım ve iş birliği gözlemi (1–4 ölçek veya kategorik gözlem notu)
  - Pedagojik rehberlik ve müdahale notları (Serbest metin)
  - Eksik kayıt / uyarı bayrakları
- **Kayıt Sıklığı:** Her etkinlik günü sonunda öğretmen tarafından her öğrenci/grup için.
- **Gerekli Veri Modeli:** Yeni `InstructorObservation` interface'i (`src/types/index.ts`).
- **Kaydetme ve Düzenleme Akışı:** `TeacherDashboard` veya `ResearchMonitoringView` üzerinden öğrenci seçilerek kaydedilir.
- **Listeleme ve Filtreleme:** Öğrenci ve gün bazlı öğretmen gözlem geçmişi listesi.
- **A4 Yazdırma Düzeni:** Eğitmen Değerlendirme Raporu çıktısı.

### Form 4: Etkinlik Performans Değerlendirme Rubriği
- **Kullanıcı Rolü:** Öğretmen (`TEACHER`)
- **Alanlar ve Soru Türleri:**
  - 9 Öğrenme Boyutu (`MOCK_LEARNING_DIMENSIONS`: Bilimsel Gözlem, Sorgulama, Ölçme, Deney, Kayıt, Karşılaştırma, Haritalama, İletişim, Yansıtma).
  - Her boyut için **1–4 Dereceli Puan ve Gözlenebilir Davranış Açıklamaları**:
    - `1`: Başlangıç (Yönlendirmeyle fark eder/yapar)
    - `2`: Gelişiyor (Temel adımları uygular, kısmen rehberlik ister)
    - `3`: Yeterli (Bağımsız olarak doğru ölçer/sorgular ve kaydeder)
    - `4`: İleri (Verileri derinlemesine yorumlar, yeni sorular üretir, liderlik eder)
  - Öğretmen geri bildirim metni.
- **Kayıt Sıklığı:** Etkinlik sonlarında veya öğretmen değerlendirme periyotlarında.
- **Gerekli Veri Modeli:** `RubricScore` (Mevcut model 9 boyut ve 1-4 puan aralığını zaten desteklemektedir).
- **Kaydetme ve Düzenleme Akışı:** Öğretmen panelinden öğrenci seçilerek 9 boyut için puan ve açıklamalar girilir.
- **Listeleme ve Filtreleme:** Öğrenci portfolyosu ve radar grafiği için entegre görünüm (`ScientificPortfolio.tsx`).
- **A4 Yazdırma Düzeni:** Rubrik Değerlendirme Çıktısı.

---

## 3. Beş Günlük Etkinlik Yapısı ve Bilimsel Değerlendirme

- **Gün Takibi:** `day_number` (1..5) ve `core_id` ile her etkinlik kesin olarak ayrıştırılır.
- **Çoklu Gözlem:** Aynı öğrenci aynı gün birden fazla `Observation` ve `Measurement` kaydedebilir (`observation_id` ilişkisiyle).
- **Eksik Kayıt Tespiti:** `ResearchMonitoringView` içerisinde gün bazlı eksik adımlar (örn. Soru var ama ölçüm yok) görsel uyarılarla (`PedagogicalAttentionPoints`) öğretmenlere raporlanır.
- **Nitel vs Nicel Ayrımı:** Doğa Gözlem Formunda nitel metinler (`Observation.observation_text`) ile nicel ölçümler (`Measurement.variable_name`, `value`, `unit`) kesin olarak ayrılmıştır.

---

## 4. Anonimleştirme ve Veri Güvenliği

- `exportService.ts` mevcut mantığı korunarak tüm öğrenci kimlikleri dışa aktarımda anonim katılımcı kodlarına (`P-XXXXX`) dönüştürülür.
- Okullar `S01`, `S02` olarak kodlanır.
- Hassas GPS koordinatları dışa aktarımda maskelenir.
- `data_status` (`REAL`, `DEMO`, `SYNTHETIC`, `TEST`) ayrımı korunarak yalnızca gerçek (`REAL`) veriler analize dahil edilir (`analysis_eligible`).

---

## 5. Önerilen Dosya ve Bileşen Yapısı

```text
src/
├── types/
│   └── index.ts (InstructorObservation eklemesi veya genişletme)
├── services/
│   ├── mockDataService.ts (Varsayılan form demo verileri)
│   └── exportService.ts (Anonimleştirilmiş dışa aktarım)
├── context/
│   └── ScienceContext.tsx (Yeni form state'leri ve action'lar)
└── components/
    ├── forms/
    │   ├── StudentReflectionForm.tsx      [YENİ] (Öğrenci Günlük Yansıtma Formu)
    │   ├── NatureObservationForm.tsx      [YENİ] (Doğa Gözlem ve Keşif Formu)
    │   ├── InstructorObservationForm.tsx  [YENİ] (Eğitmen Gözlem Formu)
    │   └── RubricEvaluationForm.tsx       [YENİ] (Etkinlik Performans Rubriği)
    ├── student/
    │   ├── ScientificPortfolio.tsx        [Mevcut / Güncellenecek]
    │   └── ParticipationCertificate.tsx   [Mevcut]
    └── teacher/
        ├── ResearchMonitoringView.tsx     [Mevcut / Entegre edilecek]
        └── TeacherDashboard.tsx           [Mevcut]
```

---

## 6. Veri Kalıcılığı ve Merkezi Veri Toplama Riskleri ve Değerlendirmesi

1. **localStorage Sınırı:** Tarayıcı tabanlı depolama, kullanıcı tarayıcı önbelleğini temizlediğinde veya farklı cihaz kullandığında veri kaybı riski taşır.
2. **Merkezi Toplama Alternatifi:** Gerçek bir backend (Supabase vb.) olmadan merkezi toplama, ancak `exportService.ts` üzerinden üretilen CSV/JSON paketlerinin öğretmen/yönetici tarafından toplanması (e-posta veya dosya yükleme yoluyla) veya tek bir ortak cihaz/cihazlar arası senkronizasyon simülasyonu ile çözülebilir.
3. **Mevcut Karar:** Proje kuralları gereği yeni paket, veritabanı veya harici servis eklenmeyecektir. Mevcut `localStorage` + Anonim CSV Export (`AdminDataExportPage`) mimarisi pilot ve DEMO aşaması için tam yeterlidir ve risk barındırmaz.

---

## 7. Test Senaryoları

- **Test 1:** Öğrenci rolündeyken 5 günlük etkinlik akışında günlük yansıtma formunun doldurulması ve kaydedilmesi.
- **Test 2:** Aynı gün içinde birden fazla nitel gözlem ve nicel ölçümün Doğa Gözlem Formu ile girilmesi.
- **Test 3:** Öğretmen rolündeyken Eğitmen Gözlem Formu ve 9 Boyutlu Rubrik Değerlendirmesinin (1-4 puan ve davranış açıklamalarıyla) tamamlanması.
- **Test 4:** Yönetici panelinden anonimleştirilmiş CSV/JSON verilerinin dışa aktarılması ve PII verilerinin gizlendiğinin doğrulanması.
- **Test 5:** `npm run build` ve `npm run lint` komutlarının hatasız çalışması.

---

## 8. Geliştirme Aşamaları ve Kabul Kriterleri

- **Aşama 1:** Veri modeli hazırlığı ve `ScienceContext` genişletmesi. (Kabul kriteri: Derleme hatası olmaması).
- **Aşama 2:** 4 form bileşeninin (`src/components/forms/`) geliştirilmesi. (Kabul kriteri: Formların interaktif çalışması ve state yönetimi).
- **Aşama 3:** Öğretmen ve öğrenci panellerine formların entegrasyonu. (Kabul kriteri: Rol bazlı erişim ve veri akışı).
- **Aşama 4:** A4 yazdırma stilleri ve export testleri. (Kabul kriteri: Temiz çıktı ve anonim CSV üretimi).

---

## 9. Canlıya Geçiş Öncesi Kontrol Listesi

- [ ] `npm run build` (Sıfır hata)
- [ ] `npm run lint` (Sıfır kritik hata)
- [ ] `git diff --check` (Whitespace hatası yok)
- [ ] `PHASE 6.1–6.6` dosyalarına dokunulmadı
- [ ] `.env` ve Supabase/Turso yapılandırmaları korunuyor
- [ ] Paket yöneticisi (`package.json`) değiştirilmedi

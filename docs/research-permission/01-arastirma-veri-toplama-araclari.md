# Araştırma veri toplama araçları (taslak)

Bu envanter kaynak kodda görülen araçları listeler; ölçek geçerliği, güvenirliği veya kurum onayı iddiası taşımaz.

| Araç | Kodda görülen alanlar | Kaynak | Durum |
|---|---|---|---|
| Doğa gözlem ve ölçüm | etkinlik, öğrenme alanı, istasyon adı/türü, değişken, sonlu sayısal değer, birim, yöntem; isteğe bağlı koordinat | NatureObservationForm, observations, measurements, map_points | Form ve API kayıtları vardır; form ölçüm ve harita noktası yazımını uçtan uca atomik yapmaz. Koordinatlar yalnızca uygulayıcı tarafından girilir. |
| Öğrenci sorusu | soru metni, çekirdek, etkinlik, gün, araştırılabilirlik ve durum | QuestionPoolPage, questions | Etkinlik kataloğundan seçim ve API kayıt akışı vardır. |
| Öğrenci yansıtması | öğrenilen, belirsiz kalan, yeni soru | StudentReflectionForm, reflections | Form/API ve REAL/DEMO statü alanı vardır; gerçek saha çalışmasında kullanılmadan önce uçtan uca kullanıcı kabul testi gerekir. |
| Öğretmen gözlemi | katılım puanı 1–4, not, pedagojik işaretler, gün | InstructorObservationForm, instructor_observations | API zorunlu alanları ve grup erişim kapsamını doğrular; nitel notlar kişisel bilgi içerebilir. |
| Rubrik | öğrenme boyutu, puan 1–4, geri bildirim | RubricEvaluationForm, rubric_scores | Sunucu 1–4 tam sayıyı ve veri statüsünü doğrular; ölçülmemiş boyutlar puanlanmış sayılmaz. |
| Tahmin | etkinlik, tahmin metni | DayResearchFlow, predictions | API kayıt yolu vardır; arayüz akışı tarayıcı kabul testine tabidir. |

Öntest/sontest aracı mevcut kaynaklarda doğrulanmamıştır. Bu nedenle bu paket herhangi bir ön-son test varmış gibi sunmaz.

Uygulama kapsamı notu: yönetim, planlama, oturum ve anonim dışa aktarma API'leri izole yerel veritabanlarında otomatik test edilir. Bu testler canlı Turso/Vercel üzerinde çalıştırılmamış, tüm öğrenci/öğretmen ekranları gerçek tarayıcıda kabul edilmemiştir. Paket bu nedenle etik/kurum başvurusu için taslaktır; saha kullanımına hazır/onaylı araç beyanı değildir.

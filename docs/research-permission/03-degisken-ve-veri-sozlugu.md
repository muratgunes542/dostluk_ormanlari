# Değişken ve veri sözlüğü (taslak)

## Araştırma tabloları

| Tablo | Alanlar | Tür / kısıt |
|---|---|---|
| questions | student_id, activity_id, core_id, question_text, is_open, is_researchable, is_measurable, teacher_score, status, day_number, data_status | Metin/boolean; puan 1–4; gün 1–5; durum REAL/DEMO/SYNTHETIC/TEST |
| observations | student_id, activity_id, core_id, observation_text, photo_url, latitude, longitude, observed_at, data_status | Metin, isteğe bağlı konum ve URL |
| measurements | observation_id, variable_name, value, unit, method, measured_at, data_status | Sayısal değer ve ölçüm tanımı |
| reflections | student_id, activity_id, learned, uncertain, new_question, created_at | Serbest metin |
| instructor_observations | student_id, teacher_id, activity_id, day_number, participation_score, observation_notes, pedagogical_flags, data_status | Puan 1–4; serbest metin/işaretler |
| rubric_scores | student_id, activity_id, dimension_id, score, teacher_id, feedback, data_status | Puan 1–4; statü migration 002 ile eklenir |
| map_points | school_id, activity_id, core_id, title, layer_type, latitude, longitude, details, data_status | TREE/QUADRAT/SOIL/WATER/LIGHT katmanı |

Katılımcı eşleştirmesi student_participant_map tablosunda tutulur ve araştırma dışa aktarımına dahil edilmemelidir. Metin alanları PII içerebileceğinden ham veri kısıtlı erişim gerektirir.

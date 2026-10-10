-- DOSTLUK ORMANLARI - 5 GÜNLÜK DEMO PROGRAMI SEED VERİSİ (Phase 2)
-- PostgreSQL RFC 4122 Hexadecimal UUID Standartlarına Tam Uyumlu Script

-- 1. OKULLAR
INSERT INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES
('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Dostluk Ormanları Demo Okulu', 'Ankara', 'Türkiye', 'İç Anadolu Bozkır ve Meşe Ormanı', 39.933400, 32.859700, 'DEMO'),
('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12', 'Karadeniz Doğa Bilim Okulu', 'Rize', 'Türkiye', 'Doğu Karadeniz Ilıman Yağmur Ormanı', 41.020100, 40.523400, 'DEMO');

-- 2. 5 BİLİMSEL ÇEKİRDEK
INSERT INTO cores (id, code, name, description, central_question, icon_name) VALUES
('c1111111-1111-1111-1111-111111111111', 'TREE', 'Benim Ağacım', 'Bir canlıyı ve çevresini bilimsel gözlem ve ölçümlerle araştırırız.', 'Bir canlıyı ve çevresini nasıl araştırırım?', 'TreeDeciduous'),
('c2222222-2222-2222-2222-222222222222', 'QUADRAT', 'Bir Metrekarede Yaşam', 'Küçük bir alandaki biyoçeşitliliği ve canlı-cansız etkileşimini inceleriz.', 'Küçük bir alanda ne kadar yaşam ve çeşitlilik var?', 'Grid'),
('c3333333-3333-3333-3333-333333333333', 'SOIL', 'Toprağın Hafızası', 'Toprağın nem, sıcaklık, doku ve su tutma özelliklerini ölçeriz.', 'Toprağın özelliklerini nasıl ölçebiliriz?', 'Mountain'),
('c4444444-4444-4444-4444-444444444444', 'WATER', 'Suyun Yolculuğu', 'Suyun akışını, toprakta tutunmasını ve bitki örtüsüyle ilişkisini araştırırız.', 'Su doğada nasıl hareket ediyor?', 'Droplets'),
('c5555555-5555-5555-5555-555555555555', 'LIGHT', 'Işığın İzinde', 'Güneş ışığının gölge boyu, buharlaşma ve yaprak yapısına etkisini analiz ederiz.', 'Işık çevresel koşulları nasıl etkiliyor?', 'Sun');

-- 3. 9 ÖĞRENME BOYUTU
INSERT INTO learning_dimensions (id, code, name, description) VALUES
('d1111111-1111-1111-1111-111111111111', 'OBS', 'Bilimsel Gözlem', 'Doğadaki ayrıntıları fark etme ve nitel tanımlama'),
('d2222222-2222-2222-2222-222222222222', 'INQ', 'Bilimsel Sorgulama', 'Açık, ölçülebilir ve araştırılabilir sorular sorma'),
('d3333333-3333-3333-3333-333333333333', 'MEA', 'Ölçme ve Veri Toplama', 'Uygun araçlarla nicel değerler elde etme'),
('d4444444-4444-4444-4444-444444444444', 'EXP', 'Bilimsel Deney/Araştırma', 'Değişkenleri belirleme ve kontrollü deney tasarlama'),
('d5555555-5555-5555-5555-555555555555', 'REC', 'Bilimsel Kayıt ve Okuryazarlık', 'Verileri tablo, çizim ve dijital ortama kaydetme'),
('d6666666-6666-6666-6666-666666666666', 'CMP', 'Veriyi Karşılaştırma ve Yorumlama', 'Değişkenler arası ilişkiyi inceleme ve grafikleştirme'),
('d7777777-7777-7777-7777-777777777777', 'MAP', 'Mekânsal Düşünme ve Haritalama', 'Verileri coğrafi koordinat ve katmanlarla eşleştirme'),
('d8888888-8888-8888-8888-888888888888', 'COM', 'Bilimsel İletişim ve İş Birliği', 'Bulguları kanıtla sunma ve grupla paylaşma'),
('d9999999-9999-9999-9999-999999999999', 'REF', 'Yansıtma ve Yeni Soru Geliştirme', 'Sonuçtan yeni merak ve araştırma soruları türetme');

-- 4. KULLANICILAR & ÖĞRENCİLER
INSERT INTO users (id, name, email, role, school_id, grade_level, data_status) VALUES
('e1111111-1111-1111-1111-111111111111', 'Ada Yılmaz', 'ada@demo.dostluk.org', 'STUDENT', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '5-6', 'DEMO'),
('e2222222-2222-2222-2222-222222222222', 'Selin Öğretmen', 'selin@demo.dostluk.org', 'TEACHER', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', NULL, 'DEMO');

INSERT INTO teachers (id, user_id, branch, role, data_status) VALUES
('f1111111-1111-1111-1111-111111111111', 'e2222222-2222-2222-2222-222222222222', 'Fen Bilimleri', 'Proje Öğretmeni', 'DEMO');

INSERT INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES
('f2222222-2222-2222-2222-222222222222', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'f1111111-1111-1111-1111-111111111111', 'Ağaç Dedektifleri Grubu', '5-6', 'DEMO');

INSERT INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES
('f3333333-3333-3333-3333-333333333333', 'e1111111-1111-1111-1111-111111111111', 'f2222222-2222-2222-2222-222222222222', 'Ada', '5-6', TRUE, 'DEMO');

-- 5. ETKİNLİK: GÖLGENİN PEŞİNDE (1. GÜN)
INSERT INTO activities (id, code, core_id, name, description, objective, level, duration_minutes, location, initial_curiosity, safety_notes, nature_ethics, backpack_items, day_number, active, data_status) VALUES
('a1111111-1111-1111-1111-111111111111', 'DO-ACT-01', 'c1111111-1111-1111-1111-111111111111', 'Gölgenin Peşinde: Ağacımın Kimlik Kartı ve Gölge Ölçümü', 'Ağacın gövde çevresi, boy tahmini ve gün içindeki gölge uzunluğunun değişimi ölçülür.', 'Güneş açısı ile gölge boyu arasındaki nicel ilişkiyi ölçmek.', '5-6', 45, 'Okul Bahçesi', 'Güneş tepedeyken gölgemiz neden kısalır?', 'Güneşe doğrudan bakılmamalıdır.', 'Ağaç kabuklarına zarar verilmemelidir.', '["Mezura", "Açıölçer", "Doğa Defteri"]'::jsonb, 1, TRUE, 'DEMO');

-- 6. GÜNLER ARASI AKTI SÜRECİ DEMO SORUSU
INSERT INTO questions (id, student_id, activity_id, core_id, question_text, is_open, is_researchable, is_measurable, teacher_score, teacher_feedback, status, transferred_to_next_research, day_number, data_status) VALUES
('b1111111-1111-1111-1111-111111111111', 'f3333333-3333-3333-3333-333333333333', 'a1111111-1111-1111-1111-111111111111', 'c3333333-3333-3333-3333-333333333333', 'Gölge değişirken ağacın altındaki toprak nemi de gölgeyle ilişkili olarak değişiyor mu?', TRUE, TRUE, TRUE, 4, '1. Gün gölge araştırmasından doğan harika bir 2. Gün toprak nemi araştırma sorusu!', 'APPROVED', TRUE, 1, 'DEMO');

-- 7. OBS & MEASUREMENTS (DO-AG-001)
INSERT INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, observed_at, data_status) VALUES
('b2222222-2222-2222-2222-222222222222', 'f3333333-3333-3333-3333-333333333333', 'a1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'DO-AG-001 Çınar ağacında saat 10:00, 12:00 ve 14:00 gölge takibi yapıldı.', 39.933800, 32.859200, NOW(), 'DEMO');

INSERT INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES
('b3333331-3333-3333-3333-333333333331', 'b2222222-2222-2222-2222-222222222222', 'Gövde Çevresi', 148.00, 'cm', 'Mezura ölçümü', 'DEMO'),
('b3333332-3333-3333-3333-333333333332', 'b2222222-2222-2222-2222-222222222222', 'Tahmini Yükseklik', 9.20, 'm', 'Ormancı yöntemi', 'DEMO'),
('b3333333-3333-3333-3333-333333333333', 'b2222222-2222-2222-2222-222222222222', 'Saat 10:00 Gölge Boyu', 8.40, 'm', 'Şerit metre', 'DEMO'),
('b3333334-3333-3333-3333-333333333334', 'b2222222-2222-2222-2222-222222222222', 'Saat 12:00 Gölge Boyu', 3.20, 'm', 'Şerit metre', 'DEMO'),
('b3333335-3333-3333-3333-333333333335', 'b2222222-2222-2222-2222-222222222222', 'Saat 14:00 Gölge Boyu', 6.80, 'm', 'Şerit metre', 'DEMO');

-- 8. HARİTA NOKTASI (DO-AG-001)
INSERT INTO map_points (id, school_id, activity_id, core_id, title, layer_type, latitude, longitude, details, data_status) VALUES
('b4444444-4444-4444-4444-444444444444', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'a1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'Ağaç DO-AG-001 (Doğu Çınarı)', 'TREE', 39.933800, 32.859200, '{"govde_cevresi": "148 cm", "yukseklik": "9.2 m", "saat_12_golge": "3.2 m"}'::jsonb, 'DEMO');

-- 9. KARDEŞ OKUL VERİSİ
INSERT INTO sister_school_comparisons (id, source_school_id, target_school_id, activity_id, variable, source_value, target_value, notes, data_status) VALUES
('b5555555-5555-5555-5555-555555555555', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12', 'a1111111-1111-1111-1111-111111111111', 'Çınar Ağacı Altı Toprak Nemi', '%38 (Ankara Bozkırı)', '%68 (Rize Yağmur Ormanı)', 'Farklı iklim koşullarının toprak nemine etkisi gözlemlendi.', 'DEMO');

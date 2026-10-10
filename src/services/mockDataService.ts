import {
  School,
  UserProfile,
  ProjectGroup,
  Student,
  Core,
  LearningDimension,
  Activity,
  ResearchQuestion,
  Observation,
  Measurement,
  MapPoint,
  SisterSchoolComparison,
  RubricScore
} from '../types';

export const MOCK_SCHOOLS: School[] = [
  {
    id: 'sch-001',
    name: 'Dostluk Ormanları Demo Okulu',
    city: 'Ankara',
    country: 'Türkiye',
    ecological_region: 'İç Anadolu Bozkır ve Meşe Ormanı',
    latitude: 39.9334,
    longitude: 32.8597,
    data_status: 'DEMO'
  },
  {
    id: 'sch-002',
    name: 'Karadeniz Doğa Bilim Okulu',
    city: 'Rize',
    country: 'Türkiye',
    ecological_region: 'Doğu Karadeniz Ilıman Yağmur Ormanı',
    latitude: 41.0201,
    longitude: 40.5234,
    data_status: 'DEMO'
  }
];

export const MOCK_USERS: UserProfile[] = [
  {
    id: 'usr-stu-001',
    name: 'Ada Yılmaz',
    email: 'ada@demo.dostluk.org',
    role: 'STUDENT',
    school_id: 'sch-001',
    grade_level: '5-6',
    data_status: 'DEMO'
  },
  {
    id: 'usr-tea-001',
    name: 'Öğr. Selin Öğretmen',
    email: 'selin@demo.dostluk.org',
    role: 'TEACHER',
    school_id: 'sch-001',
    data_status: 'DEMO'
  }
];

export const MOCK_STUDENTS: Student[] = [
  { id: 'stu-001', user_id: 'usr-stu-001', group_id: 'grp-001', display_name: 'Ada', grade_level: '5-6', demo_flag: true, data_status: 'DEMO' },
  { id: 'stu-002', group_id: 'grp-001', display_name: 'Efe', grade_level: '5-6', demo_flag: true, data_status: 'DEMO' },
  { id: 'stu-003', group_id: 'grp-001', display_name: 'Deniz', grade_level: '5-6', demo_flag: true, data_status: 'DEMO' },
  { id: 'stu-004', group_id: 'grp-002', display_name: 'Zeynep', grade_level: '7-8', demo_flag: true, data_status: 'DEMO' },
  { id: 'stu-005', group_id: 'grp-002', display_name: 'Arda', grade_level: '7-8', demo_flag: true, data_status: 'DEMO' }
];

export const MOCK_CORES: Core[] = [
  {
    id: 'core-001',
    code: 'TREE',
    name: 'Benim Ağacım',
    description: 'Bir canlıyı ve çevresini bilimsel gözlem ve ölçümlerle araştırırız.',
    central_question: 'Bir canlıyı ve çevresini nasıl araştırırım?',
    icon_name: 'TreeDeciduous'
  },
  {
    id: 'core-002',
    code: 'QUADRAT',
    name: 'Bir Metrekarede Yaşam',
    description: 'Küçük bir alandaki biyoçeşitliliği ve canlı-cansız etkileşimini inceleriz.',
    central_question: 'Küçük bir alanda ne kadar yaşam ve çeşitlilik var?',
    icon_name: 'Grid'
  },
  {
    id: 'core-003',
    code: 'SOIL',
    name: 'Toprağın Hafızası',
    description: 'Toprağın nem, sıcaklık, doku ve su tutma özelliklerini ölçeriz.',
    central_question: 'Toprağın özelliklerini nasıl ölçebiliriz?',
    icon_name: 'Mountain'
  },
  {
    id: 'core-004',
    code: 'WATER',
    name: 'Suyun Yolculuğu',
    description: 'Suyun akışını, toprakta tutunmasını ve bitki örtüsüyle ilişkisini araştırırız.',
    central_question: 'Su doğada nasıl hareket ediyor?',
    icon_name: 'Droplets'
  },
  {
    id: 'core-005',
    code: 'LIGHT',
    name: 'Işığın İzinde',
    description: 'Güneş ışığının gölge boyu, buharlaşma ve yaprak yapısına etkisini analiz ederiz.',
    central_question: 'Işık çevresel koşulları nasıl etkiliyor?',
    icon_name: 'Sun'
  }
];

export const MOCK_LEARNING_DIMENSIONS: LearningDimension[] = [
  { id: 'dim-1', code: 'OBS', name: 'Bilimsel Gözlem', description: 'Doğadaki ayrıntıları fark etme ve nitel tanımlama' },
  { id: 'dim-2', code: 'INQ', name: 'Bilimsel Sorgulama', description: 'Açık, ölçülebilir ve araştırılabilir sorular sorma' },
  { id: 'dim-3', code: 'MEA', name: 'Ölçme ve Veri Toplama', description: 'Uygun araçlarla nicel değerler elde etme' },
  { id: 'dim-4', code: 'EXP', name: 'Bilimsel Deney/Araştırma', description: 'Değişkenleri belirleme ve kontrollü deney tasarlama' },
  { id: 'dim-5', code: 'REC', name: 'Bilimsel Kayıt ve Okuryazarlık', description: 'Verileri tablo, çizim ve dijital ortama kaydetme' },
  { id: 'dim-6', code: 'CMP', name: 'Veriyi Karşılaştırma ve Yorumlama', description: 'Değişkenler arası ilişkiyi inceleme ve grafikleştirme' },
  { id: 'dim-7', code: 'MAP', name: 'Mekânsal Düşünme ve Haritalama', description: 'Verileri coğrafi koordinat ve katmanlarla eşleştirme' },
  { id: 'dim-8', code: 'COM', name: 'Bilimsel İletişim ve İş Birliği', description: 'Bulguları kanıtla sunma ve grupla paylaşma' },
  { id: 'dim-9', code: 'REF', name: 'Yansıtma ve Yeni Soru Geliştirme', description: 'Sonuçtan yeni merak ve araştırma soruları türetme' }
];

export const MOCK_ACTIVITIES: Activity[] = [
  {
    id: 'act-101',
    code: 'DO-ACT-01',
    core_id: 'core-001',
    name: 'Gölgenin Peşinde: Ağacımın Kimlik Kartı ve Gölge Ölçümü',
    description: 'Ağacın gövde çevresi, boy tahmini ve gün içindeki gölge uzunluğunun değişimi ölçülür.',
    objective: 'Güneş açısı ile gölge boyu arasındaki nicel ilişkiyi ölçmek ve kaydetmek.',
    level: '5-6',
    duration_minutes: 45,
    location: 'Okul Bahçesi / Ağaçlık Alan',
    initial_curiosity: 'Güneş tepedeyken gölgemiz neden kısalır?',
    safety_notes: 'Doğrudan güneşe bakılmamalıdır. Engebeli zeminde dikkatli yürünmelidir.',
    nature_ethics: 'Ağaç kabuklarına zarar vermeden mezura sarılmalıdır.',
    backpack_items: ['Mezura', 'Açıölçer', 'Doğa Defteri', 'Termometre'],
    day_number: 1,
    active: true,
    data_status: 'DEMO'
  },
  {
    id: 'act-102',
    code: 'DO-ACT-02',
    core_id: 'core-003',
    name: 'Gölgeden Toprağa: Nem ve Sıcaklık İlişkisi',
    description: 'Ağaç altındaki gölgeli alan ile açık alandaki toprağın nem ve sıcaklığı karşılaştırılır.',
    objective: 'Gölgenin toprak nemi ve sıcaklığı üzerindeki koruyucu etkisini veriyle kanıtlamak.',
    level: '5-6',
    duration_minutes: 50,
    location: 'Ağaç Altı ve Açık Saha',
    initial_curiosity: 'Dün sorduğumuz gibi: Ağacın gölgesi toprağın nemini koruyor olabilir mi?',
    safety_notes: 'Toprak nem probu kullanılırken sivri uçlara dikkat ediniz.',
    nature_ethics: 'Toprak canlılarının yuvaları bozulmamalıdır.',
    backpack_items: ['Toprak Nem Ölçer', 'Toprak Termometresi', 'Büyüteç'],
    day_number: 2,
    active: true,
    data_status: 'DEMO'
  }
];

// Günler arası soru aktarımı senaryosu verisi:
export const MOCK_RESEARCH_QUESTIONS: ResearchQuestion[] = [
  {
    id: 'q-001',
    student_id: 'stu-001',
    student_name: 'Ada',
    activity_id: 'act-101',
    core_id: 'core-001',
    question_text: 'Ağacın gölgesi gün içinde saat saat nasıl değişiyor?',
    is_open: true,
    is_researchable: true,
    is_measurable: true,
    teacher_score: 4,
    teacher_feedback: 'Açık, zaman ve uzunluk değişkenleriyle ölçülebilir mükemmel bir araştırma sorusu!',
    status: 'APPROVED',
    transferred_to_next_research: false,
    day_number: 1,
    data_status: 'DEMO',
    created_at: '2026-10-07T09:00:00Z'
  },
  {
    id: 'q-002',
    student_id: 'stu-001',
    student_name: 'Ada',
    activity_id: 'act-101',
    core_id: 'core-003',
    question_text: 'Gölge değiştikçe ağacın altındaki toprak nemi de gün boyu değişiyor mu?',
    is_open: true,
    is_researchable: true,
    is_measurable: true,
    teacher_score: 4,
    teacher_feedback: 'Dünkü gölge araştırmasından doğan çok nitelikli bir devam sorusu! 2. Gün araştırması olarak onaylandı.',
    status: 'APPROVED',
    transferred_to_next_research: true, // GÜNLER ARASI AKTI
    day_number: 1,
    data_status: 'DEMO',
    created_at: '2026-10-07T14:30:00Z'
  }
];

export const MOCK_OBSERVATIONS: Observation[] = [
  {
    id: 'obs-001',
    student_id: 'stu-001',
    activity_id: 'act-101',
    core_id: 'core-001',
    observation_text: 'DO-AG-001 kodlu Doğu Çınarı ağacı incelendi. Gövde çevresi geniş ve yaprakları sık.',
    latitude: 39.9338,
    longitude: 32.8592,
    observed_at: '2026-10-07T10:00:00Z',
    data_status: 'DEMO'
  }
];

export const MOCK_MEASUREMENTS: Measurement[] = [
  { id: 'm-1', observation_id: 'obs-001', variable_name: 'Gövde Çevresi', value: 148, unit: 'cm', method: '1.3m yükseklikten mezura ölçümü', measured_at: '2026-10-07T10:00:00Z', data_status: 'DEMO' },
  { id: 'm-2', observation_id: 'obs-001', variable_name: 'Tahmini Yükseklik', value: 9.2, unit: 'm', method: 'Ormancı gölge-boy oranı yöntemi', measured_at: '2026-10-07T10:05:00Z', data_status: 'DEMO' },
  { id: 'm-3', observation_id: 'obs-001', variable_name: 'Saat 10:00 Gölge Boyu', value: 8.4, unit: 'm', method: 'Şerit metre ile ağaç dibinden ölçüm', measured_at: '2026-10-07T10:10:00Z', data_status: 'DEMO' },
  { id: 'm-4', observation_id: 'obs-001', variable_name: 'Saat 12:00 Gölge Boyu', value: 3.2, unit: 'm', method: 'Şerit metre ile ağaç dibinden ölçüm', measured_at: '2026-10-07T12:00:00Z', data_status: 'DEMO' },
  { id: 'm-5', observation_id: 'obs-001', variable_name: 'Saat 14:00 Gölge Boyu', value: 6.8, unit: 'm', method: 'Şerit metre ile ağaç dibinden ölçüm', measured_at: '2026-10-07T14:00:00Z', data_status: 'DEMO' },
  { id: 'm-6', observation_id: 'obs-001', variable_name: 'Gölgeli Alan Toprak Nemi', value: 38, unit: '%', method: 'Dijital toprak probu', measured_at: '2026-10-07T14:15:00Z', data_status: 'DEMO' },
  { id: 'm-7', observation_id: 'obs-001', variable_name: 'Güneşli Alan Toprak Nemi', value: 22, unit: '%', method: 'Dijital toprak probu', measured_at: '2026-10-07T14:20:00Z', data_status: 'DEMO' }
];

export const MOCK_MAP_POINTS: MapPoint[] = [
  {
    id: 'mp-001',
    school_id: 'sch-001',
    activity_id: 'act-101',
    core_id: 'core-001',
    title: 'Ağaç DO-AG-001 (Doğu Çınarı)',
    layer_type: 'TREE',
    latitude: 39.9338,
    longitude: 32.8592,
    details: {
      govde_cevresi: '148 cm',
      yukseklik: '9.2 m',
      saat_12_golge: '3.2 m',
      toprak_nemi: '%38'
    },
    data_status: 'DEMO'
  },
  {
    id: 'mp-002',
    school_id: 'sch-001',
    activity_id: 'act-102',
    core_id: 'core-002',
    title: '1 m² Biyoçeşitlilik Deney Alanı #1',
    layer_type: 'QUADRAT',
    latitude: 39.9341,
    longitude: 32.8599,
    details: {
      bitki_turu: '4 farklı tur',
      canli_sayisi: '18 Karınca, 3 Solucan',
      isik_durumu: 'Yarı gölge'
    },
    data_status: 'DEMO'
  },
  {
    id: 'mp-003',
    school_id: 'sch-001',
    core_id: 'core-003',
    title: 'Toprak Profil ve Nem İstasyonu A',
    layer_type: 'SOIL',
    latitude: 39.9332,
    longitude: 32.8588,
    details: {
      dokum: 'Tınlı Toprak',
      pH: '6.8',
      nem: '%31'
    },
    data_status: 'DEMO'
  },
  {
    id: 'mp-004',
    school_id: 'sch-001',
    core_id: 'core-004',
    title: 'Su Süzülme ve Akış Gözlem Noktası',
    layer_type: 'WATER',
    latitude: 39.9329,
    longitude: 32.8601,
    details: {
      egim: '12 derece',
      suzume_suresi: '42 saniye / 100ml'
    },
    data_status: 'DEMO'
  },
  {
    id: 'mp-005',
    school_id: 'sch-001',
    core_id: 'core-005',
    title: 'Güneş / Gölge Işık İzleme Noktası',
    layer_type: 'LIGHT',
    latitude: 39.9345,
    longitude: 32.8590,
    details: {
      isik_yogunlugu: '48,000 lux',
      sicaklik: '24.2 °C'
    },
    data_status: 'DEMO'
  }
];

export const MOCK_SISTER_SCHOOL_COMPARISONS: SisterSchoolComparison[] = [
  {
    id: 'ssc-001',
    source_school_id: 'sch-001',
    source_school_name: 'Dostluk Ormanları Demo Okulu (Ankara)',
    target_school_id: 'sch-002',
    target_school_name: 'Karadeniz Doğa Bilim Okulu (Rize)',
    activity_id: 'act-101',
    variable: 'Çınar Ağacı Altı Toprak Nemi',
    source_value: '%38 (Ankara - Bozkır İklimi)',
    target_value: '%68 (Rize - Yağmur Ormanı İklimi)',
    notes: 'Aynı ölçüm yöntemi kullanılmıştır. İklim ve yağış rejiminin toprak nemine doğrudan etkisi gözlemlenmiştir.',
    data_status: 'DEMO'
  }
];

export const MOCK_RUBRIC_SCORES: RubricScore[] = [
  {
    id: 'rub-001',
    student_id: 'stu-001',
    activity_id: 'act-101',
    dimension_id: 'dim-2', // Bilimsel Sorgulama
    score: 4, // 4: İleri
    teacher_id: 'usr-tea-001',
    feedback: 'Soru açık, araştırılabilir ve ölçülebilir nitelikte.',
    created_at: '2026-10-07T15:00:00Z'
  },
  {
    id: 'rub-002',
    student_id: 'stu-001',
    activity_id: 'act-101',
    dimension_id: 'dim-3', // Ölçme ve Veri Toplama
    score: 3, // 3: Yeterli
    teacher_id: 'usr-tea-001',
    feedback: '3 farklı zaman diliminde ölçüm başarılı şekilde tamamlandı.',
    created_at: '2026-10-07T15:00:00Z'
  }
];

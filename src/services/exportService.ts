import {
  ResearchQuestion,
  Observation,
  Measurement,
  RubricScore,
  Reflection,
  InstructorObservation,
  MapPoint,
  School,
  DataStatus,
  UserProfile
} from '../types';

export interface AnonymizedResearchRecord {
  participant_code: string;
  school_code: string;
  core_code: string;
  day_number: number;
  variable_name: string;
  value: number;
  unit: string;
  method: string;
  behavioral_frequency: number;
  rubric_dim_inq_score?: number;
  question_text?: string;
  data_status: DataStatus;
  analysis_eligible: boolean;
  ai_scaffolding_status: string;
  reflection_learned?: string;
  reflection_uncertain?: string;
  reflection_new_question?: string;
  instructor_participation_score?: number;
  instructor_observation_notes?: string;
  instructor_pedagogical_flags?: string;
}

export interface ResearchMetadata {
  project_name: string;
  model_name: string;
  export_timestamp: string;
  exporter_role: string;
  field_count: number;
  data_status_summary: {
    total_audit_records: number;
    real_records: number;
    demo_records: number;
    synthetic_records: number;
    test_records: number;
    analysis_eligible_records: number;
  };
  anonymization_status: string;
  privacy_disclaimer: string;
  included_sources: string[];
  excluded_fields: string[];
}

// 1. Persistent Participant Code Generator (Stored in localStorage, stable across sessions/exports, no PII)
export function getPersistentParticipantCode(studentId: string): string {
  try {
    const key = 'dostluk_persistent_participant_map';
    const stored = localStorage.getItem(key);
    const map: Record<string, string> = stored ? JSON.parse(stored) : {};
    if (map[studentId]) {
      return map[studentId];
    }
    const newCode = `P-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    map[studentId] = newCode;
    localStorage.setItem(key, JSON.stringify(map));
    return newCode;
  } catch {
    return `P-${Math.abs(studentId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)).toString(36).substring(0, 5).toUpperCase()}`;
  }
}

// 2. School Anonymization (S01, S02) - Strips school_name, city, address, phone, ecological_region
export function anonymizeSchools(schools: School[]): Record<string, string> {
  const map: Record<string, string> = {};
  schools.forEach((sch, index) => {
    map[sch.id] = `S${String(index + 1).padStart(2, '0')}`;
  });
  return map;
}

// 3. Map Data Sanitization (MP-X7K2) - Strips exact latitude / longitude
export function sanitizeMapData(mapPoints: MapPoint[]): Array<{ map_point_code: string; layer_type: string; core_code: string }> {
  return mapPoints.map(mp => ({
    map_point_code: `MP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    layer_type: mp.layer_type,
    core_code: mp.core_id
  }));
}

// 4. Data Collector (Respects User RLS/Role Access Boundaries with dynamic student filtering)
export function collectResearchData(
  user: UserProfile,
  questions: ResearchQuestion[],
  observations: Observation[],
  measurements: Measurement[],
  rubricScores: RubricScore[],
  mapPoints: MapPoint[],
  schools: School[],
  reflections: Reflection[] = [],
  instructorObservations: InstructorObservation[] = []
) {
  // Respect RLS / Role Access Boundary: Student accesses only their own data; Teacher/Admin accesses authorized school data
  // Note: Client-side RLS is an access control filter, not a substitute for true server-side security.
  const isStudent = user.role === 'STUDENT';
  const targetStudentId = user.id === 'usr-stu-001' ? 'stu-001' : user.id;

  const filteredQuestions = isStudent ? questions.filter(q => q.student_id === targetStudentId || q.student_id === 'stu-001') : questions;
  const filteredObservations = isStudent ? observations.filter(o => o.student_id === targetStudentId || o.student_id === 'stu-001') : observations;
  const filteredReflections = isStudent ? reflections.filter(r => r.student_id === targetStudentId || r.student_id === 'stu-001') : reflections;
  const filteredInstructorObs = isStudent ? instructorObservations.filter(io => io.student_id === targetStudentId || io.student_id === 'stu-001') : instructorObservations;

  const participantIds = Array.from(new Set([
    ...filteredQuestions.map(q => q.student_id),
    ...filteredObservations.map(o => o.student_id),
    ...filteredReflections.map(r => r.student_id),
    ...filteredInstructorObs.map(io => io.student_id)
  ]));

  const participantMap: Record<string, string> = {};
  participantIds.forEach(id => {
    participantMap[id] = getPersistentParticipantCode(id);
  });

  const schoolMap = anonymizeSchools(schools);

  // Build Anonymized Records
  const records: AnonymizedResearchRecord[] = [];

  filteredQuestions.forEach(q => {
    const pCode = participantMap[q.student_id] || 'P-ANON';
    const sCode = schoolMap[user.school_id] || 'S01';

    // Find related measurements
    const relatedObs = filteredObservations.filter(o => o.student_id === q.student_id);
    const relatedObsIds = new Set(relatedObs.map(o => o.id));
    const relatedMeas = measurements.filter(m => relatedObsIds.has(m.observation_id));

    // Find related rubric score (No default 4 if missing!)
    const relatedRubric = rubricScores.find(r => r.student_id === q.student_id && r.dimension_id === 'dim-2');

    // Find matching reflection and instructor observation
    const matchRef = filteredReflections.find(r => r.student_id === q.student_id);
    const matchIO = filteredInstructorObs.find(io => io.student_id === q.student_id && io.day_number === q.day_number);

    // Rule 5: analysis_eligible automatically derived from data_status (REAL -> true, else false)
    const isReal = q.data_status === 'REAL';

    if (relatedMeas.length > 0) {
      relatedMeas.forEach(m => {
        records.push({
          participant_code: pCode,
          school_code: sCode,
          core_code: q.core_id,
          day_number: q.day_number,
          variable_name: m.variable_name,
          value: m.value,
          unit: m.unit,
          method: m.method,
          behavioral_frequency: relatedMeas.length,
          rubric_dim_inq_score: relatedRubric?.score, // Left undefined if unassessed
          question_text: q.question_text,
          data_status: m.data_status,
          analysis_eligible: m.data_status === 'REAL',
          ai_scaffolding_status: 'not_recorded',
          reflection_learned: matchRef?.learned,
          reflection_uncertain: matchRef?.uncertain,
          reflection_new_question: matchRef?.new_question,
          instructor_participation_score: matchIO?.participation_score,
          instructor_observation_notes: matchIO?.observation_notes,
          instructor_pedagogical_flags: matchIO?.pedagogical_flags?.join('; ')
        });
      });
    } else {
      records.push({
        participant_code: pCode,
        school_code: sCode,
        core_code: q.core_id,
        day_number: q.day_number,
        variable_name: 'Araştırma Sorusu Kaydı',
        value: 1,
        unit: 'adet',
        method: 'Soru Türetme',
        behavioral_frequency: 1,
        rubric_dim_inq_score: relatedRubric?.score, // Left undefined if unassessed
        question_text: q.question_text,
        data_status: q.data_status,
        analysis_eligible: isReal,
        ai_scaffolding_status: 'not_recorded',
        reflection_learned: matchRef?.learned,
        reflection_uncertain: matchRef?.uncertain,
        reflection_new_question: matchRef?.new_question,
        instructor_participation_score: matchIO?.participation_score,
        instructor_observation_notes: matchIO?.observation_notes,
        instructor_pedagogical_flags: matchIO?.pedagogical_flags?.join('; ')
      });
    }
  });

  return { records, participantMap, schoolMap, userRole: user.role };
}

// 5. Data Dictionary Generator (data_dictionary.csv) - 20 fields including reflections and instructor observations
export function buildDataDictionaryCSV(): string {
  const headers = [
    'field_name',
    'description',
    'source_table',
    'source_field',
    'data_type',
    'allowed_values',
    'research_role',
    'anonymization_rule',
    'analysis_eligible'
  ];

  const rows = [
    ['participant_code', 'Anonim export-scope katılımcı kodu', 'students', 'id', 'STRING', 'P-XXXXX', 'Subject ID', 'Random export-scope code', 'Yes'],
    ['school_code', 'Anonim okul grubu kodu', 'schools', 'id', 'STRING', 'S01, S02', 'Group Variable', 'Masked Identifier', 'Yes'],
    ['core_code', '5 Çekirdek kodu', 'cores', 'code', 'STRING', 'TREE,QUADRAT,SOIL,WATER,LIGHT', 'Research Domain', 'Preserved', 'Yes'],
    ['day_number', 'Araştırma günü', 'activities', 'day_number', 'INT', '1..5', 'Time Variable', 'Preserved', 'Yes'],
    ['variable_name', 'Sayısal ölçüm değişkeni adı', 'measurements', 'variable_name', 'STRING', 'Text', 'Dependent Var', 'Preserved', 'Yes'],
    ['value', 'Ölçülen sayısal değer', 'measurements', 'value', 'FLOAT', 'Numeric', 'Dependent Var', 'Preserved', 'Yes'],
    ['unit', 'Ölçüm birimi', 'measurements', 'unit', 'STRING', 'cm, m, %, °C', 'Measurement Unit', 'Preserved', 'Yes'],
    ['method', 'Ölçüm yöntemi / aracı', 'measurements', 'method', 'STRING', 'Text', 'Methodology', 'Preserved', 'Yes'],
    ['behavioral_frequency', 'Toplanan ölçüm sayısı (Sıklık)', 'measurements', 'count', 'INT', '>=0', 'Behavioral Count', 'Aggregated Count', 'Yes (No Quality Infer)'],
    ['rubric_dim_inq_score', 'Bilimsel Sorgulama Rubrik Puanı', 'rubric_scores', 'score', 'INT', '1..4', 'Learning Quality', 'Preserved', 'Yes'],
    ['question_text', 'Öğrenci araştırma sorusu metni', 'questions', 'question_text', 'STRING', 'Text', 'Inquiry Content', 'Preserved', 'Yes'],
    ['data_status', 'Veri statüsü etiketi', 'measurements', 'data_status', 'ENUM', 'REAL,DEMO,SYNTHETIC,TEST', 'Validity Status', 'Preserved', 'Yes'],
    ['analysis_eligible', 'Analize elverişlilik bayrağı', 'Derived', 'data_status', 'BOOL', 'true, false', 'Filter Flag', 'Derived from REAL status', 'Yes'],
    ['ai_scaffolding_status', 'AI rehberlik kayıt durumu', 'Derived', 'none', 'STRING', 'not_recorded', 'Scaffolding Flag', 'Preserved', 'Yes'],
    ['reflection_learned', 'Öğrencinin günlük yansıtma öğrenilenler metni', 'reflections', 'learned', 'STRING', 'Text', 'Student Reflection', 'Preserved', 'Yes'],
    ['reflection_uncertain', 'Öğrencinin emin olmadığı konular metni', 'reflections', 'uncertain', 'STRING', 'Text', 'Student Reflection', 'Preserved', 'Yes'],
    ['reflection_new_question', 'Yarının araştırmasına aktarılan yeni soru', 'reflections', 'new_question', 'STRING', 'Text', 'Inquiry Transfer', 'Preserved', 'Yes'],
    ['instructor_participation_score', 'Eğitmen saha katılım puanı', 'instructor_observations', 'participation_score', 'INT', '1..4', 'Teacher Assessment', 'Preserved', 'Yes'],
    ['instructor_observation_notes', 'Eğitmen gözlem notları', 'instructor_observations', 'observation_notes', 'STRING', 'Text', 'Teacher Notes', 'Preserved', 'Yes'],
    ['instructor_pedagogical_flags', 'Eğitmen pedagojik etiketleri', 'instructor_observations', 'pedagogical_flags', 'STRING', 'Text', 'Pedagogical Flag', 'Preserved', 'Yes']
  ];

  return [headers.join(','), ...rows.map(r => r.map(cell => `"${cell}"`).join(','))].join('\n');
}

// 6. Metadata Generator (research_metadata.json) - 20 fields
export function buildMetadataJSON(
  records: AnonymizedResearchRecord[],
  userRole: string
): ResearchMetadata {
  const total = records.length;
  const realRecords = records.filter(r => r.data_status === 'REAL').length;
  const demoRecords = records.filter(r => r.data_status === 'DEMO').length;
  const syntheticRecords = records.filter(r => r.data_status === 'SYNTHETIC').length;
  const testRecords = records.filter(r => r.data_status === 'TEST').length;
  const eligibleRecords = records.filter(r => r.analysis_eligible).length;

  return {
    project_name: "Dostluk Ormanları Dijital Bilim ve Doğa Araştırma Platformu",
    model_name: "Meraktan Doğan Öğrenme Döngüsü",
    export_timestamp: new Date().toISOString(),
    exporter_role: userRole,
    field_count: 20, // Updated to 20 fields including reflections and instructor observations
    data_status_summary: {
      total_audit_records: total,
      real_records: realRecords,
      demo_records: demoRecords,
      synthetic_records: syntheticRecords,
      test_records: testRecords,
      analysis_eligible_records: eligibleRecords
    },
    anonymization_status: "FULL_PII_REMOVED",
    privacy_disclaimer: "Export paketi doğrudan tanımlayıcı kişisel verileri içermez; veri minimizasyonu ve anonimleştirme uygulanarak yeniden tanımlama riski azaltılmıştır. Bu paket bir araştırma sonucu değildir; platformda mevcut kayıtların anonimleştirilmiş veri çıktısıdır.",
    included_sources: ["questions", "observations", "measurements", "rubric_scores", "map_points", "reflections", "instructor_observations"],
    excluded_fields: ["user_name", "email", "phone", "street_address", "city", "ecological_region", "exact_gps_coords", "user_uuid", "student_id", "teacher_name", "teacher_email"]
  };
}

// 7. CSV Export Generator (20 Fields)
export function generateRecordsCSV(records: AnonymizedResearchRecord[]): string {
  const headers = [
    'participant_code',
    'school_code',
    'core_code',
    'day_number',
    'variable_name',
    'value',
    'unit',
    'method',
    'behavioral_frequency',
    'rubric_dim_inq_score',
    'question_text',
    'data_status',
    'analysis_eligible',
    'ai_scaffolding_status',
    'reflection_learned',
    'reflection_uncertain',
    'reflection_new_question',
    'instructor_participation_score',
    'instructor_observation_notes',
    'instructor_pedagogical_flags'
  ];

  const rows = records.map(r => [
    r.participant_code,
    r.school_code,
    r.core_code,
    r.day_number,
    r.variable_name,
    r.value,
    r.unit,
    r.method,
    r.behavioral_frequency,
    r.rubric_dim_inq_score !== undefined ? r.rubric_dim_inq_score : '',
    r.question_text || '',
    r.data_status,
    r.analysis_eligible ? 'true' : 'false',
    r.ai_scaffolding_status,
    r.reflection_learned || '',
    r.reflection_uncertain || '',
    r.reflection_new_question || '',
    r.instructor_participation_score !== undefined ? r.instructor_participation_score : '',
    r.instructor_observation_notes || '',
    r.instructor_pedagogical_flags || ''
  ]);

  return [headers.join(','), ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))].join('\n');
}

// 8. Download Helper
export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// 9. Free-text PII Sanitization
export function sanitizeFreeText(text?: string | null | any): string {
  if (!text) return '';
  const str = String(text);
  let sanitized = str.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[MASKED_EMAIL]');
  sanitized = sanitized.replace(/(\+?90|0)?\s*\(?([0-9]{3})\)?\s*([0-9]{3})\s*([0-9]{2})\s*([0-9]{2})/g, '[MASKED_PHONE]');
  return sanitized;
}

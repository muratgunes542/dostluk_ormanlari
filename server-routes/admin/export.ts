import { db } from '../../src/lib/db';
import { getAuthUser } from '../lib/auth';
import { sendJson, sendError } from '../lib/http';
import { anonymizeSchools, generateRecordsCSV, AnonymizedResearchRecord, sanitizeFreeText } from '../../src/services/exportService';

const eligibleRealStudents = `
  SELECT st.id
  FROM students st
  JOIN project_groups pg ON pg.id = st.group_id
  JOIN schools s ON s.id = pg.school_id
  WHERE st.data_status = 'REAL'
    AND pg.data_status = 'REAL'
    AND s.data_status = 'REAL'
`;

function escapeCsvFormulaValues(record: AnonymizedResearchRecord): AnonymizedResearchRecord {
  const safeRecord = { ...record };
  for (const [key, value] of Object.entries(safeRecord)) {
    const firstCharacterCode = typeof value === 'string' ? value.charCodeAt(0) : -1;
    const startsWithControl = firstCharacterCode >= 0 && (firstCharacterCode <= 0x1f || firstCharacterCode === 0x7f);
    if (typeof value === 'string' && (startsWithControl || /^\s*[=+\-@]/.test(value))) {
      (safeRecord as any)[key] = `'${value}`;
    }
  }
  return safeRecord;
}

async function getPersistentParticipantCodeDB(dbClient: any, studentId: string): Promise<string> {
  const res = await dbClient.execute({
    sql: `SELECT participant_code FROM student_participant_map WHERE student_id = ?`,
    args: [studentId]
  });
  if (res.rows.length > 0) {
    return res.rows[0].participant_code as string;
  }
  const newCode = `P-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
  try {
    await dbClient.execute({
      sql: `INSERT OR IGNORE INTO student_participant_map (student_id, participant_code) VALUES (?, ?)`,
      args: [studentId, newCode]
    });
    const verify = await dbClient.execute({
      sql: `SELECT participant_code FROM student_participant_map WHERE student_id = ?`,
      args: [studentId]
    });
    return verify.rows[0].participant_code as string;
  } catch {
    return `P-${Math.abs(studentId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)).toString(36).substring(0, 5).toUpperCase()}`;
  }
}

export default async function handler(req: any, res: any) {
  const user = await getAuthUser(req);

  if (!user) {
    return sendError(res, 401, 'Unauthorized: Valid session required for data export');
  }

  if (user.role !== 'ADMIN') {
    return sendError(res, 403, 'Forbidden: Admin access required for data export');
  }

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const [qRes, obsRes, measRes, refRes, ioRes, rubRes, mpRes, schRes, stuRes, grpRes] = await Promise.all([
      db.execute({ sql: `SELECT q.* FROM questions q WHERE q.data_status = 'REAL' AND q.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT o.* FROM observations o WHERE o.data_status = 'REAL' AND o.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT m.* FROM measurements m JOIN observations o ON o.id = m.observation_id WHERE m.data_status = 'REAL' AND o.data_status = 'REAL' AND o.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT r.* FROM reflections r WHERE r.data_status = 'REAL' AND r.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT io.* FROM instructor_observations io WHERE io.data_status = 'REAL' AND io.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT r.* FROM rubric_scores r WHERE r.data_status = 'REAL' AND r.student_id IN (${eligibleRealStudents})` }),
      db.execute("SELECT mp.* FROM map_points mp WHERE mp.data_status = 'REAL' AND mp.school_id IN (SELECT id FROM schools WHERE data_status = 'REAL')"),
      db.execute("SELECT * FROM schools WHERE data_status = 'REAL'"),
      db.execute({ sql: `SELECT st.* FROM students st WHERE st.id IN (${eligibleRealStudents})` }),
      db.execute("SELECT pg.* FROM project_groups pg JOIN schools s ON s.id = pg.school_id WHERE pg.data_status = 'REAL' AND s.data_status = 'REAL'")
    ]);

    const questions = qRes.rows;
    const observations = obsRes.rows;
    const measurements = measRes.rows;
    const reflections = refRes.rows;
    const instructorObservations = ioRes.rows;
    const rubricScores = rubRes.rows;
    const schools = schRes.rows as any[];
    const students = stuRes.rows as any[];
    const groups = grpRes.rows as any[];

    const studentSchoolMap: Record<string, string> = {};
    const groupSchoolMap: Record<string, string> = {};
    groups.forEach((g: any) => {
      if (g.id && g.school_id) groupSchoolMap[g.id] = g.school_id;
    });
    students.forEach((s: any) => {
      if (s.id && s.group_id && groupSchoolMap[s.group_id]) {
        studentSchoolMap[s.id] = groupSchoolMap[s.group_id];
      }
    });

    const studentIds = Array.from(new Set([
      ...questions.map((q: any) => q.student_id),
      ...observations.map((o: any) => o.student_id),
      ...reflections.map((r: any) => r.student_id),
      ...instructorObservations.map((io: any) => io.student_id)
    ]));

    const participantMap: Record<string, string> = {};
    for (const id of studentIds) {
      if (id) {
        participantMap[id as string] = await getPersistentParticipantCodeDB(db, id as string);
      }
    }

    const schoolMap = anonymizeSchools(schools as any);
    const records: AnonymizedResearchRecord[] = [];

    questions.forEach((q: any) => {
      const pCode = participantMap[q.student_id] || 'P-ANON';
      const recordSchoolId = studentSchoolMap[q.student_id] || q.school_id;
      const sCode = recordSchoolId ? (schoolMap[recordSchoolId] || 'S-UNKNOWN') : 'S-UNKNOWN';

      const relatedObs = observations.filter((o: any) => o.student_id === q.student_id);
      const relatedObsIds = new Set(relatedObs.map((o: any) => o.id));
      const relatedMeas = measurements.filter((m: any) => relatedObsIds.has(m.observation_id));

      const relatedRubric = rubricScores.find((r: any) => r.student_id === q.student_id && r.dimension_id === 'dim-2');
      const matchRef = reflections.find((r: any) => r.student_id === q.student_id);
      const matchIO = instructorObservations.find((io: any) => io.student_id === q.student_id && io.day_number === q.day_number);

      const isReal = q.data_status === 'REAL';
      const sanitizedQText = sanitizeFreeText(q.question_text);
      const sanitizedRefLearned = sanitizeFreeText(matchRef?.learned);
      const sanitizedRefUncertain = sanitizeFreeText(matchRef?.uncertain);
      const sanitizedRefNewQ = sanitizeFreeText(matchRef?.new_question);
      const sanitizedIONotes = sanitizeFreeText(matchIO?.observation_notes);

      if (relatedMeas.length > 0) {
        relatedMeas.forEach((m: any) => {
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
            rubric_dim_inq_score: relatedRubric ? (relatedRubric.score as number) : undefined,
            question_text: sanitizedQText,
            data_status: m.data_status as any,
            analysis_eligible: m.data_status === 'REAL',
            ai_scaffolding_status: 'not_recorded',
            reflection_learned: sanitizedRefLearned,
            reflection_uncertain: sanitizedRefUncertain,
            reflection_new_question: sanitizedRefNewQ,
            instructor_participation_score: matchIO ? (matchIO.participation_score as number) : undefined,
            instructor_observation_notes: sanitizedIONotes,
            instructor_pedagogical_flags: matchIO?.pedagogical_flags as any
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
          rubric_dim_inq_score: relatedRubric ? (relatedRubric.score as number) : undefined,
          question_text: sanitizedQText,
          data_status: q.data_status as any,
          analysis_eligible: isReal,
          ai_scaffolding_status: 'not_recorded',
          reflection_learned: sanitizedRefLearned,
          reflection_uncertain: sanitizedRefUncertain,
          reflection_new_question: sanitizedRefNewQ,
          instructor_participation_score: matchIO ? (matchIO.participation_score as number) : undefined,
          instructor_observation_notes: sanitizedIONotes,
          instructor_pedagogical_flags: matchIO?.pedagogical_flags as any
        });
      }
    });

    const csvContent = generateRecordsCSV(records.map(escapeCsvFormulaValues));

    const stats = {
      total_records: records.length,
      questions_count: questions.length,
      observations_count: observations.length,
      measurements_count: measurements.length,
      reflections_count: reflections.length,
      instructor_observations_count: instructorObservations.length,
      rubric_scores_count: rubricScores.length,
      map_points_count: mpRes.rows.length,
      by_day: {
        day_1: records.filter(r => r.day_number === 1).length,
        day_2: records.filter(r => r.day_number === 2).length,
        day_3: records.filter(r => r.day_number === 3).length,
        day_4: records.filter(r => r.day_number === 4).length,
        day_5: records.filter(r => r.day_number === 5).length,
      }
    };

    return sendJson(res, 200, {
      success: true,
      stats,
      csv: csvContent
    });
  } catch (err: any) {
    return sendError(res, 500, err.message);
  }
}

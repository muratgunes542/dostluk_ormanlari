import { db } from '../../src/lib/db';
import { getSessionUser } from '../../src/server/auth';
import { getPersistentParticipantCode, anonymizeSchools, generateRecordsCSV, AnonymizedResearchRecord } from '../../src/services/exportService';

function parseCookies(cookieHeader: string): Record<string, string> {
  const list: Record<string, string> = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    if (parts.length === 2) {
      list[parts[0].trim()] = decodeURIComponent(parts[1].trim());
    }
  });
  return list;
}

export default async function handler(req: any, res: any) {
  const cookies = parseCookies(req.headers.cookie || '');
  const user = await getSessionUser(cookies['dostluk_session']);

  if (!user || user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Forbidden: Admin access required for data export' });
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const [qRes, obsRes, measRes, refRes, ioRes, rubRes, mpRes, schRes] = await Promise.all([
      db.execute('SELECT * FROM questions'),
      db.execute('SELECT * FROM observations'),
      db.execute('SELECT * FROM measurements'),
      db.execute('SELECT * FROM reflections'),
      db.execute('SELECT * FROM instructor_observations'),
      db.execute('SELECT * FROM rubric_scores'),
      db.execute('SELECT * FROM map_points'),
      db.execute('SELECT * FROM schools')
    ]);

    const questions = qRes.rows;
    const observations = obsRes.rows;
    const measurements = measRes.rows;
    const reflections = refRes.rows;
    const instructorObservations = ioRes.rows;
    const rubricScores = rubRes.rows;
    const schools = schRes.rows as any[];

    const studentIds = Array.from(new Set([
      ...questions.map((q: any) => q.student_id),
      ...observations.map((o: any) => o.student_id),
      ...reflections.map((r: any) => r.student_id),
      ...instructorObservations.map((io: any) => io.student_id)
    ]));

    const participantMap: Record<string, string> = {};
    studentIds.forEach(id => {
      if (id) {
        participantMap[id] = getPersistentParticipantCode(id as string);
      }
    });

    const schoolMap = anonymizeSchools(schools as any);
    const records: AnonymizedResearchRecord[] = [];

    questions.forEach((q: any) => {
      const pCode = participantMap[q.student_id] || 'P-ANON';
      const sCode = schoolMap[q.school_id || 'sch-001'] || 'S01';

      const relatedObs = observations.filter((o: any) => o.student_id === q.student_id);
      const relatedObsIds = new Set(relatedObs.map((o: any) => o.id));
      const relatedMeas = measurements.filter((m: any) => relatedObsIds.has(m.observation_id));

      const relatedRubric = rubricScores.find((r: any) => r.student_id === q.student_id && r.dimension_id === 'dim-2');
      const matchRef = reflections.find((r: any) => r.student_id === q.student_id);
      const matchIO = instructorObservations.find((io: any) => io.student_id === q.student_id && io.day_number === q.day_number);

      const isReal = q.data_status === 'REAL';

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
            question_text: q.question_text,
            data_status: m.data_status as any,
            analysis_eligible: m.data_status === 'REAL',
            ai_scaffolding_status: 'not_recorded',
            reflection_learned: matchRef?.learned as any,
            reflection_uncertain: matchRef?.uncertain as any,
            reflection_new_question: matchRef?.new_question as any,
            instructor_participation_score: matchIO ? (matchIO.participation_score as number) : undefined,
            instructor_observation_notes: matchIO?.observation_notes as any,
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
          question_text: q.question_text,
          data_status: q.data_status as any,
          analysis_eligible: isReal,
          ai_scaffolding_status: 'not_recorded',
          reflection_learned: matchRef?.learned as any,
          reflection_uncertain: matchRef?.uncertain as any,
          reflection_new_question: matchRef?.new_question as any,
          instructor_participation_score: matchIO ? (matchIO.participation_score as number) : undefined,
          instructor_observation_notes: matchIO?.observation_notes as any,
          instructor_pedagogical_flags: matchIO?.pedagogical_flags as any
        });
      }
    });

    const csvContent = generateRecordsCSV(records);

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

    return res.status(200).json({
      success: true,
      stats,
      csv: csvContent
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

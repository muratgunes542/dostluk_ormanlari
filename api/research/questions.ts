import { db } from '../../src/lib/db';
import { getSessionUser, getVerifiedDataStatus } from '../../src/server/auth';
import { canReadStudentData, getOwnStudentId, getTeacherId, isUnprivilegedRole } from '../../src/server/dataAuthorization';
import { beginIdempotency, completeIdempotency, abortIdempotency, IdempotencyReservation } from '../../src/server/idempotency';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';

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
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (req.method === 'GET') {
    if (isUnprivilegedRole(user)) return res.status(403).json({ error: 'Role is not authorized to read questions' });
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return res.status(404).json({ error: 'Question not found' });
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return res.status(403).json({ error: 'Unauthorized to read question' });
        }
      }
      let query = `
        SELECT q.* FROM questions q
        JOIN students s ON q.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility=await demoVisibilityClause('q');

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return res.status(403).json({ error: 'Student record not found' });
        query += ' WHERE q.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Role is not authorized to read questions' });
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += ' AND q.id = ?';
        params.push(id);
      }

      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({ questions: result.rows });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (isUnprivilegedRole(user)) {
      return res.status(403).json({ error: 'Role is not authorized to modify research data' });
    }

    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return res.status(400).json({ error: 'Invalid or unclassified user data status' });
    }

    let reservation: IdempotencyReservation | null = null;
    try {
      const { id, studentId, activityId, coreId, questionText, dayNumber } = req.body || {};
      const qId = id || `q-${Date.now()}`;

      let targetStudentId: string | null = null;

      if (user.role === 'STUDENT') {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return res.status(403).json({ error: 'Student record not found' });
      } else if (user.role === 'TEACHER') {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return res.status(403).json({ error: 'Teacher unauthorized to add data for student outside their school scope' });
        }
        targetStudentId = targetId;
      } else if (user.role === 'ADMIN') {
        targetStudentId = studentId;
        if (!targetStudentId) return res.status(400).json({ error: 'Student ID required' });
      } else {
        return res.status(403).json({ error: 'Role is not authorized to create questions' });
      }

      const idempotency = await beginIdempotency(req, user, 'research/questions', req.body || {});
      if (idempotency.kind === 'replay') {
        return res.status(idempotency.statusCode).json(idempotency.body);
      }
      if (idempotency.kind === 'conflict') {
        return res.status(409).json({ error: idempotency.message });
      }
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return res.status(404).json({ error: 'Question not found' });
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return res.status(403).json({ error: 'Unauthorized to modify this question' });
        }
        await db.execute({
          sql: `UPDATE questions SET student_id = ?, activity_id = ?, core_id = ?, question_text = ?, day_number = ?, data_status = ? WHERE id = ?`,
          args: [targetStudentId, activityId || null, coreId || 'core-001', questionText, dayNumber || 1, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [qId, targetStudentId, activityId || null, coreId || 'core-001', questionText, dayNumber || 1, verifiedStatus]
        });
      }

      const responseBody = { success: true, id: qId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return res.status(201).json(responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PUT') {
    if (user.role !== 'ADMIN' && user.role !== 'TEACHER') return res.status(403).json({ error: 'Only a teacher can review a question' });
    const { id, score, feedback, status, transferredToNextResearch } = req.body || {};
    if (!id || !['APPROVED','REJECTED','NEEDS_REVISION','TRANSFERRED'].includes(status)) return res.status(400).json({ error: 'Question ID and a valid review status are required' });
    const rubricScore=Number(score);
    if (!Number.isInteger(rubricScore) || rubricScore<1 || rubricScore>4) return res.status(400).json({ error: 'Score must be an integer from 1 to 4' });
    const question=await db.execute({sql:`SELECT student_id FROM questions WHERE id=?`,args:[id]});
    if(!question.rows[0])return res.status(404).json({error:'Question not found'});
    if(!await canReadStudentData(user,question.rows[0].student_id as string))return res.status(403).json({error:'Question is outside your assigned groups'});
    await db.execute({sql:`UPDATE questions SET teacher_score=?,teacher_feedback=?,status=?,transferred_to_next_research=? WHERE id=?`,args:[rubricScore,feedback||null,status,Number(Boolean(transferredToNextResearch)),id]});
    return res.status(200).json({success:true});
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user) || user.role === 'DEMO_VIEWER') return res.status(403).json({ error: 'Role is not authorized to delete questions' });
    const id = req.body?.id || req.query?.id;
    if (!id) return res.status(400).json({ error: 'Question ID required' });
    const record = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return res.status(404).json({ error: 'Question not found' });
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return res.status(403).json({ error: 'Unauthorized to delete question' });
    await db.execute({ sql: `DELETE FROM questions WHERE id = ?`, args: [id] });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

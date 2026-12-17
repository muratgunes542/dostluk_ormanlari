import { db } from '../../src/lib/db';
import { getVerifiedDataStatus } from '../../src/server/auth';
import { canReadStudentData, getOwnStudentId, getTeacherId, isUnprivilegedRole } from '../../src/server/dataAuthorization';
import { beginIdempotency, completeIdempotency, abortIdempotency, IdempotencyReservation } from '../../src/server/idempotency';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';
import { getAuthUser } from '../lib/auth';
import { sendJson, sendError } from '../lib/http';
import { validateScore } from '../lib/validation';

export default async function handler(req: any, res: any) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, 'Unauthorized');
  }

  if (req.method === 'GET') {
    if (isUnprivilegedRole(user)) return sendError(res, 403, 'Role is not authorized to read questions');
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, 'Question not found');
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return sendError(res, 403, 'Unauthorized to read question');
        }
      }
      let query = `
        SELECT q.* FROM questions q
        JOIN students s ON q.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility = await demoVisibilityClause('q');

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, 'Student record not found');
        query += ' WHERE q.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role !== 'ADMIN') {
        return sendError(res, 403, 'Role is not authorized to read questions');
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += ' AND q.id = ?';
        params.push(id);
      }

      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { questions: result.rows });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'POST') {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, 'Role is not authorized to modify research data');
    }

    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, 'Invalid or unclassified user data status');
    }

    let reservation: IdempotencyReservation | null = null;
    try {
      const { id, studentId, activityId, coreId, questionText, dayNumber } = req.body || {};
      const qId = id || `q-${Date.now()}`;

      let targetStudentId: string | null = null;

      if (user.role === 'STUDENT') {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return sendError(res, 403, 'Student record not found');
      } else if (user.role === 'TEACHER') {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return sendError(res, 403, 'Teacher unauthorized to add data for student outside their school scope');
        }
        targetStudentId = targetId;
      } else if (user.role === 'ADMIN') {
        targetStudentId = studentId;
        if (!targetStudentId) return sendError(res, 400, 'Student ID required');
      } else {
        return sendError(res, 403, 'Role is not authorized to create questions');
      }

      const idempotency = await beginIdempotency(req, user, 'research/questions', req.body || {});
      if (idempotency.kind === 'replay') {
        return sendJson(res, idempotency.statusCode, idempotency.body);
      }
      if (idempotency.kind === 'conflict') {
        return sendError(res, 409, idempotency.message);
      }
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, 'Question not found');
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, 'Unauthorized to modify this question');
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
      return sendJson(res, 201, responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'PUT') {
    if (user.role !== 'ADMIN' && user.role !== 'TEACHER') return sendError(res, 403, 'Only a teacher can review a question');
    const { id, score, feedback, status, transferredToNextResearch } = req.body || {};
    if (!id || !['APPROVED','REJECTED','NEEDS_REVISION','TRANSFERRED'].includes(status)) return sendError(res, 400, 'Question ID and a valid review status are required');
    const rubricScore = validateScore(score);
    if (rubricScore === null) return sendError(res, 400, 'Score must be an integer from 1 to 4');
    const question = await db.execute({ sql: `SELECT student_id FROM questions WHERE id=?`, args: [id] });
    if (!question.rows[0]) return sendError(res, 404, 'Question not found');
    if (!await canReadStudentData(user, question.rows[0].student_id as string)) return sendError(res, 403, 'Question is outside your assigned groups');
    await db.execute({ sql: `UPDATE questions SET teacher_score=?,teacher_feedback=?,status=?,transferred_to_next_research=? WHERE id=?`, args: [rubricScore, feedback || null, status, Number(Boolean(transferredToNextResearch)), id] });
    return sendJson(res, 200, { success: true });
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user) || user.role === 'DEMO_VIEWER') return sendError(res, 403, 'Role is not authorized to delete questions');
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, 'Question ID required');
    const record = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, 'Question not found');
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return sendError(res, 403, 'Unauthorized to delete question');
    await db.execute({ sql: `DELETE FROM questions WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }

  return sendError(res, 405, 'Method not allowed');
}

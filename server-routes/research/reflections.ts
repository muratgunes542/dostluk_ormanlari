import { db } from '../../src/lib/db';
import { getVerifiedDataStatus } from '../../src/server/auth';
import { canReadStudentData, getOwnStudentId, getTeacherId, isUnprivilegedRole } from '../../src/server/dataAuthorization';
import { beginIdempotency, completeIdempotency, abortIdempotency, IdempotencyReservation } from '../../src/server/idempotency';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';
import { getAuthUser } from '../lib/auth';
import { sendJson, sendError } from '../lib/http';

export default async function handler(req: any, res: any) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, 'Unauthorized');
  }

  if (req.method === 'GET') {
    if (isUnprivilegedRole(user)) return sendError(res, 403, 'Role is not authorized to read reflections');
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, 'Reflection not found');
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return sendError(res, 403, 'Unauthorized to read reflection');
        }
      }
      let query = `
        SELECT r.* FROM reflections r
        JOIN students s ON r.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility = await demoVisibilityClause('r');

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, 'Student record not found');
        query += ' WHERE r.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role !== 'ADMIN') {
        return sendError(res, 403, 'Role is not authorized to read reflections');
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) { query += ' AND r.id = ?'; params.push(id); }

      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { reflections: result.rows });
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
      const { id, studentId, activityId, learned, uncertain, newQuestion } = req.body || {};
      const refId = id || `ref-${Date.now()}`;
      if (!activityId || typeof learned !== 'string' || !learned.trim() || typeof uncertain !== 'string' || !uncertain.trim()) return sendError(res, 400, 'Activity and both reflection responses are required.');

      let targetStudentId: string | null = null;

      if (user.role === 'STUDENT') {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return sendError(res, 403, 'Student record not found');
      } else if (user.role === 'TEACHER') {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return sendError(res, 403, 'Teacher unauthorized to add reflection for student outside their school scope');
        }
        targetStudentId = targetId;
      } else if (user.role === 'ADMIN') {
        if (!studentId) return sendError(res, 400, 'Student ID required');
        targetStudentId = studentId;
      } else {
        return sendError(res, 403, 'Role is not authorized to create reflections');
      }

      const idempotency = await beginIdempotency(req, user, 'research/reflections', req.body || {});
      if (idempotency.kind === 'replay') return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === 'conflict') return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, 'Reflection not found');
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, 'Unauthorized to modify this reflection');
        }
        await db.execute({
          sql: `UPDATE reflections SET student_id = ?, activity_id = ?, learned = ?, uncertain = ?, new_question = ?, data_status = ? WHERE id = ?`,
          args: [targetStudentId, activityId, learned.trim(), uncertain.trim(), typeof newQuestion === 'string' && newQuestion.trim() ? newQuestion.trim() : null, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO reflections (id, student_id, activity_id, learned, uncertain, new_question, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [refId, targetStudentId, activityId, learned.trim(), uncertain.trim(), typeof newQuestion === 'string' && newQuestion.trim() ? newQuestion.trim() : null, verifiedStatus]
        });
      }

      const responseBody = { success: true, id: refId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user)) return sendError(res, 403, 'Role is not authorized to delete reflections');
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, 'Reflection ID required');
    const record = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, 'Reflection not found');
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return sendError(res, 403, 'Unauthorized to delete reflection');
    await db.execute({ sql: `DELETE FROM reflections WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }

  return sendError(res, 405, 'Method not allowed');
}

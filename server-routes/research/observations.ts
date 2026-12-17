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
    if (isUnprivilegedRole(user)) return sendError(res, 403, 'Role is not authorized to read observations');
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, 'Observation not found');
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return sendError(res, 403, 'Unauthorized to read observation');
        }
      }
      let query = `
        SELECT o.* FROM observations o
        JOIN students s ON o.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility = await demoVisibilityClause('o');

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, 'Student record not found');
        query += ' WHERE o.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role !== 'ADMIN') {
        return sendError(res, 403, 'Role is not authorized to read observations');
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) { query += ' AND o.id = ?'; params.push(id); }

      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { observations: result.rows });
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
      const { id, studentId, activityId, coreId, observationText, latitude, longitude } = req.body || {};
      const obsId = id || `obs-${Date.now()}`;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (existing.rows.length && (!await canReadStudentData(user, existing.rows[0].student_id as string) || (studentId && studentId !== existing.rows[0].student_id))) return sendError(res, 403, 'Unauthorized to modify this observation');
      }
      const hasCoordinates = latitude !== undefined && latitude !== null && longitude !== undefined && longitude !== null;
      if (hasCoordinates && (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) || Number(latitude) < -90 || Number(latitude) > 90 || Number(longitude) < -180 || Number(longitude) > 180)) return sendError(res, 400, 'Coordinates are invalid.');

      let targetStudentId: string | null = null;

      if (user.role === 'STUDENT') {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return sendError(res, 403, 'Student record not found');
      } else if (user.role === 'TEACHER') {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return sendError(res, 403, 'Teacher unauthorized to add observation for student outside their school scope');
        }
        targetStudentId = targetId;
      } else if (user.role === 'ADMIN') {
        if (!studentId) return sendError(res, 400, 'Student ID required');
        targetStudentId = studentId;
      } else {
        return sendError(res, 403, 'Role is not authorized to create observations');
      }
      if (!activityId || !coreId || typeof observationText !== 'string' || !observationText.trim()) return sendError(res, 400, 'Activity, learning area, and observation text are required.');

      const idempotency = await beginIdempotency(req, user, 'research/observations', req.body || {});
      if (idempotency.kind === 'replay') return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === 'conflict') return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, 'Observation not found');
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, 'Unauthorized to modify this observation');
        }
        await db.execute({
          sql: `UPDATE observations SET student_id = ?, activity_id = ?, core_id = ?, observation_text = ?, latitude = ?, longitude = ?, data_status = ? WHERE id = ?`,
          args: [targetStudentId, activityId, coreId, observationText.trim(), hasCoordinates ? Number(latitude) : null, hasCoordinates ? Number(longitude) : null, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [obsId, targetStudentId, activityId, coreId, observationText.trim(), hasCoordinates ? Number(latitude) : null, hasCoordinates ? Number(longitude) : null, verifiedStatus]
        });
      }

      const responseBody = { success: true, id: obsId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user)) return sendError(res, 403, 'Role is not authorized to delete observations');
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, 'Observation ID required');
    const record = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, 'Observation not found');
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return sendError(res, 403, 'Unauthorized to delete observation');
    await db.execute({ sql: `DELETE FROM observations WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }

  return sendError(res, 405, 'Method not allowed');
}

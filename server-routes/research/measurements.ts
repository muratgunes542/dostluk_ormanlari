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
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, 'Role is not authorized to read research data');
    }
    try {
      let query = `
        SELECT m.* FROM measurements m
        JOIN observations o ON m.observation_id = o.id
      `;
      const params: any[] = [];
      const visibility = await demoVisibilityClause('m');
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({
          sql: `SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
          args: [id]
        });
        if (record.rows.length === 0) return sendError(res, 404, 'Measurement not found');
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return sendError(res, 403, 'Unauthorized to read measurement');
        }
      }

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        query += ' WHERE o.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ` WHERE EXISTS (
          SELECT 1 FROM students s
          JOIN project_groups pg ON s.group_id = pg.id
          JOIN teachers t ON pg.teacher_id = t.id
          WHERE s.id = o.student_id AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
        )`;
        params.push(user.school_id, teacherId, user.id);
      } else if (user.role !== 'ADMIN') {
        return sendError(res, 403, 'Role is not authorized to read measurements');
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += ' AND m.id = ?';
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { measurements: result.rows });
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
      const { id, observationId, variableName, value, unit, method } = req.body || {};
      const mId = id || `m-${Date.now()}`;
      if (!observationId) return sendError(res, 400, 'Observation ID required');
      if (typeof variableName !== 'string' || !variableName.trim() || typeof unit !== 'string' || !unit.trim() || typeof method !== 'string' || !method.trim() || value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) return sendError(res, 400, 'Measurement variable, finite value, unit, and method are required.');

      const observation = await db.execute({
        sql: `SELECT id, student_id FROM observations WHERE id = ?`,
        args: [observationId]
      });
      if (observation.rows.length === 0) return sendError(res, 404, 'Observation not found');
      if (!await canReadStudentData(user, observation.rows[0].student_id as string)) {
        return sendError(res, 403, 'Unauthorized to modify measurement for this observation');
      }

      const idempotency = await beginIdempotency(req, user, 'research/measurements', req.body || {});
      if (idempotency.kind === 'replay') return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === 'conflict') return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({
          sql: `SELECT m.id, o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
          args: [id]
        });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, 'Measurement not found');
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string)) {
          await abortIdempotency(reservation);
          return sendError(res, 403, 'Unauthorized to modify existing measurement');
        }
        await db.execute({
          sql: `UPDATE measurements SET observation_id = ?, variable_name = ?, value = ?, unit = ?, method = ?, data_status = ? WHERE id = ?`,
          args: [observationId, variableName.trim(), Number(value), unit.trim(), method.trim(), verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [mId, observationId, variableName.trim(), Number(value), unit.trim(), method.trim(), verifiedStatus]
        });
      }

      const responseBody = { success: true, id: mId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, 'Role is not authorized to modify research data');
    }
    try {
      const { id } = req.body || req.query || {};
      if (!id) return sendError(res, 400, 'Measurement ID required');

      const record = await db.execute({
        sql: `SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
        args: [id]
      });
      if (record.rows.length === 0) return sendError(res, 404, 'Measurement not found');
      if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
        return sendError(res, 403, 'Unauthorized to delete measurement');
      }

      await db.execute({
        sql: `DELETE FROM measurements WHERE id = ?`,
        args: [id]
      });

      return sendJson(res, 200, { success: true });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  return sendError(res, 405, 'Method not allowed');
}

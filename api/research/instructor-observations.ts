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
    if (isUnprivilegedRole(user)) return sendError(res, 403, 'Role is not authorized to read instructor observations');
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM instructor_observations WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, 'Instructor observation not found');
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return sendError(res, 403, 'Unauthorized to read instructor observation');
        }
      }
      let query = `
        SELECT io.* FROM instructor_observations io
        JOIN students s ON io.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility = await demoVisibilityClause('io');

      if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, 'Student record not found');
        query += ' WHERE io.student_id = ?';
        params.push(studentId);
      } else if (user.role !== 'ADMIN') {
        return sendError(res, 403, 'Role is not authorized to read instructor observations');
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) { query += ' AND io.id = ?'; params.push(id); }

      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { instructorObservations: result.rows });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'POST') {
    if (isUnprivilegedRole(user) || user.role === 'STUDENT') {
      return sendError(res, 403, 'Unauthorized to add instructor observations');
    }

    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, 'Invalid or unclassified user data status');
    }

    let reservation: IdempotencyReservation | null = null;
    try {
      const { id, studentId, activityId, dayNumber, participationScore, observationNotes, pedagogicalFlags } = req.body || {};
      const ioId = id || `io-${Date.now()}`;
      if (!studentId) return sendError(res, 400, 'Student ID required.');
      const targetId = studentId;
      const flagsStr = Array.isArray(pedagogicalFlags) ? pedagogicalFlags.join('; ') : (pedagogicalFlags || '');
      if (!await canReadStudentData(user, targetId)) {
        return sendError(res, 403, 'Teacher unauthorized to add observation for student outside their assigned group');
      }
      if (!activityId || typeof observationNotes !== 'string' || !observationNotes.trim()) return sendError(res, 400, 'Activity and observation notes are required.');
      if (!Number.isInteger(Number(dayNumber)) || Number(dayNumber) < 1 || !Number.isInteger(Number(participationScore)) || Number(participationScore) < 1 || Number(participationScore) > 4) return sendError(res, 400, 'Day number and participation score are invalid.');

      const idempotency = await beginIdempotency(req, user, 'research/instructor-observations', req.body || {});
      if (idempotency.kind === 'replay') return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === 'conflict') return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM instructor_observations WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, 'Instructor observation not found');
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, 'Unauthorized to modify this instructor observation');
        }
        await db.execute({
          sql: `UPDATE instructor_observations SET student_id = ?, teacher_id = ?, activity_id = ?, day_number = ?, participation_score = ?, observation_notes = ?, pedagogical_flags = ?, data_status = ? WHERE id = ?`,
          args: [targetId, user.id, activityId, Number(dayNumber), Number(participationScore), observationNotes.trim(), flagsStr, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO instructor_observations (id, student_id, teacher_id, activity_id, day_number, participation_score, observation_notes, pedagogical_flags, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [ioId, targetId, user.id, activityId, Number(dayNumber), Number(participationScore), observationNotes.trim(), flagsStr, verifiedStatus]
        });
      }

      const responseBody = { success: true, id: ioId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user) || user.role === 'STUDENT') return sendError(res, 403, 'Role is not authorized to delete instructor observations');
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, 'Instructor observation ID required');
    const record = await db.execute({ sql: `SELECT student_id FROM instructor_observations WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, 'Instructor observation not found');
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return sendError(res, 403, 'Unauthorized to delete instructor observation');
    await db.execute({ sql: `DELETE FROM instructor_observations WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }

  return sendError(res, 405, 'Method not allowed');
}

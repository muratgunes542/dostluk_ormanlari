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
    if (isUnprivilegedRole(user)) return res.status(403).json({ error: 'Role is not authorized to read observations' });
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return res.status(404).json({ error: 'Observation not found' });
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return res.status(403).json({ error: 'Unauthorized to read observation' });
        }
      }
      let query = `
        SELECT o.* FROM observations o
        JOIN students s ON o.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility=await demoVisibilityClause('o');

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return res.status(403).json({ error: 'Student record not found' });
        query += ' WHERE o.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Role is not authorized to read observations' });
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) { query += ' AND o.id = ?'; params.push(id); }

      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({ observations: result.rows });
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
      const { id, studentId, activityId, coreId, observationText, latitude, longitude } = req.body || {};
      const obsId = id || `obs-${Date.now()}`;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (existing.rows.length && (!await canReadStudentData(user, existing.rows[0].student_id as string) || (studentId && studentId !== existing.rows[0].student_id))) return res.status(403).json({ error: 'Unauthorized to modify this observation' });
      }
      const hasCoordinates = latitude !== undefined && latitude !== null && longitude !== undefined && longitude !== null;
      if (hasCoordinates && (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) || Number(latitude) < -90 || Number(latitude) > 90 || Number(longitude) < -180 || Number(longitude) > 180)) return res.status(400).json({ error: 'Coordinates are invalid.' });

      let targetStudentId: string | null = null;

      if (user.role === 'STUDENT') {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return res.status(403).json({ error: 'Student record not found' });
      } else if (user.role === 'TEACHER') {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return res.status(403).json({ error: 'Teacher unauthorized to add observation for student outside their school scope' });
        }
        targetStudentId = targetId;
      } else if (user.role === 'ADMIN') {
        if (!studentId) return res.status(400).json({ error: 'Student ID required' });
        targetStudentId = studentId;
      } else {
        return res.status(403).json({ error: 'Role is not authorized to create observations' });
      }
      if (!activityId || !coreId || typeof observationText !== 'string' || !observationText.trim()) return res.status(400).json({ error: 'Activity, learning area, and observation text are required.' });

      const idempotency = await beginIdempotency(req, user, 'research/observations', req.body || {});
      if (idempotency.kind === 'replay') return res.status(idempotency.statusCode).json(idempotency.body);
      if (idempotency.kind === 'conflict') return res.status(409).json({ error: idempotency.message });
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return res.status(404).json({ error: 'Observation not found' });
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return res.status(403).json({ error: 'Unauthorized to modify this observation' });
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
      return res.status(201).json(responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user)) return res.status(403).json({ error: 'Role is not authorized to delete observations' });
    const id = req.body?.id || req.query?.id;
    if (!id) return res.status(400).json({ error: 'Observation ID required' });
    const record = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return res.status(404).json({ error: 'Observation not found' });
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return res.status(403).json({ error: 'Unauthorized to delete observation' });
    await db.execute({ sql: `DELETE FROM observations WHERE id = ?`, args: [id] });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

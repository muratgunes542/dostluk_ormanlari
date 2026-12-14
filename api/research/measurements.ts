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
    if (isUnprivilegedRole(user)) {
      return res.status(403).json({ error: 'Role is not authorized to read research data' });
    }
    try {
      let query = `
        SELECT m.* FROM measurements m
        JOIN observations o ON m.observation_id = o.id
      `;
      const params: any[] = [];
      const visibility=await demoVisibilityClause('m');
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({
          sql: `SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
          args: [id]
        });
        if (record.rows.length === 0) return res.status(404).json({ error: 'Measurement not found' });
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return res.status(403).json({ error: 'Unauthorized to read measurement' });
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
        return res.status(403).json({ error: 'Role is not authorized to read measurements' });
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += ' AND m.id = ?';
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({ measurements: result.rows });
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
      const { id, observationId, variableName, value, unit, method } = req.body || {};
      const mId = id || `m-${Date.now()}`;
      if (!observationId) return res.status(400).json({ error: 'Observation ID required' });
      if (typeof variableName !== 'string' || !variableName.trim() || typeof unit !== 'string' || !unit.trim() || typeof method !== 'string' || !method.trim() || value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) return res.status(400).json({ error: 'Measurement variable, finite value, unit, and method are required.' });

      const observation = await db.execute({
        sql: `SELECT id, student_id FROM observations WHERE id = ?`,
        args: [observationId]
      });
      if (observation.rows.length === 0) return res.status(404).json({ error: 'Observation not found' });
      if (!await canReadStudentData(user, observation.rows[0].student_id as string)) {
        return res.status(403).json({ error: 'Unauthorized to modify measurement for this observation' });
      }

      const idempotency = await beginIdempotency(req, user, 'research/measurements', req.body || {});
      if (idempotency.kind === 'replay') return res.status(idempotency.statusCode).json(idempotency.body);
      if (idempotency.kind === 'conflict') return res.status(409).json({ error: idempotency.message });
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({
          sql: `SELECT m.id, o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
          args: [id]
        });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return res.status(404).json({ error: 'Measurement not found' });
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string)) {
          await abortIdempotency(reservation);
          return res.status(403).json({ error: 'Unauthorized to modify existing measurement' });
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
      return res.status(201).json(responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user)) {
      return res.status(403).json({ error: 'Role is not authorized to modify research data' });
    }
    try {
      const { id } = req.body || req.query || {};
      if (!id) return res.status(400).json({ error: 'Measurement ID required' });

      const record = await db.execute({
        sql: `SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
        args: [id]
      });
      if (record.rows.length === 0) return res.status(404).json({ error: 'Measurement not found' });
      if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
        return res.status(403).json({ error: 'Unauthorized to delete measurement' });
      }

      await db.execute({
        sql: `DELETE FROM measurements WHERE id = ?`,
        args: [id]
      });

      return res.status(200).json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

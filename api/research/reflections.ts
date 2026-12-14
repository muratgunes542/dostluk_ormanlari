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
    if (isUnprivilegedRole(user)) return res.status(403).json({ error: 'Role is not authorized to read reflections' });
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return res.status(404).json({ error: 'Reflection not found' });
        if (!await canReadStudentData(user, record.rows[0].student_id as string)) {
          return res.status(403).json({ error: 'Unauthorized to read reflection' });
        }
      }
      let query = `
        SELECT r.* FROM reflections r
        JOIN students s ON r.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];
      const visibility=await demoVisibilityClause('r');

      if (user.role === 'STUDENT') {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return res.status(403).json({ error: 'Student record not found' });
        query += ' WHERE r.student_id = ?';
        params.push(studentId);
      } else if (user.role === 'TEACHER') {
        const teacherId = await getTeacherId(user);
        query += ' WHERE pg.school_id = ? AND pg.teacher_id = ?';
        params.push(user.school_id, teacherId);
      } else if (user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Role is not authorized to read reflections' });
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) { query += ' AND r.id = ?'; params.push(id); }

      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({ reflections: result.rows });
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
      const { id, studentId, activityId, learned, uncertain, newQuestion } = req.body || {};
      const refId = id || `ref-${Date.now()}`;
      if (!activityId || typeof learned !== 'string' || !learned.trim() || typeof uncertain !== 'string' || !uncertain.trim()) return res.status(400).json({ error: 'Activity and both reflection responses are required.' });

      let targetStudentId: string | null = null;

      if (user.role === 'STUDENT') {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return res.status(403).json({ error: 'Student record not found' });
      } else if (user.role === 'TEACHER') {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return res.status(403).json({ error: 'Teacher unauthorized to add reflection for student outside their school scope' });
        }
        targetStudentId = targetId;
      } else if (user.role === 'ADMIN') {
        if (!studentId) return res.status(400).json({ error: 'Student ID required' });
        targetStudentId = studentId;
      } else {
        return res.status(403).json({ error: 'Role is not authorized to create reflections' });
      }

      const idempotency = await beginIdempotency(req, user, 'research/reflections', req.body || {});
      if (idempotency.kind === 'replay') return res.status(idempotency.statusCode).json(idempotency.body);
      if (idempotency.kind === 'conflict') return res.status(409).json({ error: idempotency.message });
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return res.status(404).json({ error: 'Reflection not found' });
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id as string) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return res.status(403).json({ error: 'Unauthorized to modify this reflection' });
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
      return res.status(201).json(responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user)) return res.status(403).json({ error: 'Role is not authorized to delete reflections' });
    const id = req.body?.id || req.query?.id;
    if (!id) return res.status(400).json({ error: 'Reflection ID required' });
    const record = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return res.status(404).json({ error: 'Reflection not found' });
    if (!await canReadStudentData(user, record.rows[0].student_id as string)) return res.status(403).json({ error: 'Unauthorized to delete reflection' });
    await db.execute({ sql: `DELETE FROM reflections WHERE id = ?`, args: [id] });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

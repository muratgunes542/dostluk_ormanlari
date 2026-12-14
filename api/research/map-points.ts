import { db } from '../../src/lib/db';
import { getSessionUser, getVerifiedDataStatus } from '../../src/server/auth';
import { canTeacherAccessSchool, isUnprivilegedRole } from '../../src/server/dataAuthorization';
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
      return res.status(403).json({ error: 'Role is not authorized to read map points' });
    }
    try {
      const id = req.query?.id;
      let query = 'SELECT mp.* FROM map_points mp';
      const params: any[] = [];
      if (id) {
        const record = await db.execute({ sql: `SELECT school_id FROM map_points WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return res.status(404).json({ error: 'Map point not found' });
        if (user.role !== 'ADMIN' && user.role !== 'STUDENT' && !await canTeacherAccessSchool(user, record.rows[0].school_id as string)) {
          return res.status(403).json({ error: 'Unauthorized to read map point' });
        }
        if (user.role === 'STUDENT' && record.rows[0].school_id !== user.school_id) {
          return res.status(403).json({ error: 'Unauthorized to read map point' });
        }
      }
      if (user.role === 'STUDENT') {
        query += ' WHERE school_id = ?';
        params.push(user.school_id);
      } else if (user.role === 'TEACHER') {
        query += ` WHERE EXISTS (
          SELECT 1 FROM project_groups pg
          JOIN teachers t ON pg.teacher_id = t.id
          WHERE pg.school_id = map_points.school_id AND t.user_id = ?
        )`;
        params.push(user.id);
      } else if (user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Role is not authorized to read map points' });
      }
      query += query.includes(' WHERE ') ? ` AND ${await demoVisibilityClause('mp')}` : ` WHERE ${await demoVisibilityClause('mp')}`;
      if (id) {
        query += ' AND mp.id = ?';
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({
        mapPoints: result.rows.map(r => ({
          ...r,
          details: typeof r.details === 'string' ? JSON.parse(r.details as string) : r.details
        }))
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (isUnprivilegedRole(user) || user.role === 'STUDENT') {
      return res.status(403).json({ error: 'Role is not authorized to modify map points' });
    }
    let reservation: IdempotencyReservation | null = null;
    try {
      const { id, schoolId, activityId, coreId, title, layerType, latitude, longitude, details } = req.body || {};
      const mpId = id || `mp-${Date.now()}`;
      const detailsStr = typeof details === 'object' ? JSON.stringify(details) : (details || '{}');
      const verifiedDataStatus = getVerifiedDataStatus(user);
      if (!verifiedDataStatus) return res.status(400).json({ error: 'Invalid or unclassified user data status' });
      const targetSchoolId = user.role === 'ADMIN' ? (schoolId || user.school_id) : user.school_id;
      if (!targetSchoolId) return res.status(403).json({ error: 'School scope is required' });
      if (schoolId && schoolId !== targetSchoolId) {
        return res.status(403).json({ error: 'Cannot create or modify map points outside your school scope' });
      }
      if (user.role === 'TEACHER' && !await canTeacherAccessSchool(user, targetSchoolId)) {
        return res.status(403).json({ error: 'Teacher is not authorized for this school' });
      }

      const idempotency = await beginIdempotency(req, user, 'research/map-points', req.body || {});
      if (idempotency.kind === 'replay') return res.status(idempotency.statusCode).json(idempotency.body);
      if (idempotency.kind === 'conflict') return res.status(409).json({ error: idempotency.message });
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({
          sql: `SELECT id, school_id FROM map_points WHERE id = ?`,
          args: [id]
        });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return res.status(404).json({ error: 'Map point not found' });
        }
        if (user.role !== 'ADMIN' && existing.rows[0].school_id !== targetSchoolId) {
          await abortIdempotency(reservation);
          return res.status(403).json({ error: 'Cannot modify map point outside your school scope' });
        }
        await db.execute({
          sql: `UPDATE map_points SET school_id = ?, activity_id = ?, core_id = ?, title = ?, layer_type = ?, latitude = ?, longitude = ?, details = ?, data_status = ? WHERE id = ?`,
          args: [targetSchoolId, activityId || null, coreId || 'core-001', title, layerType || 'TREE', latitude, longitude, detailsStr, verifiedDataStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO map_points (id, school_id, activity_id, core_id, title, layer_type, latitude, longitude, details, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [mpId, targetSchoolId, activityId || null, coreId || 'core-001', title, layerType || 'TREE', latitude, longitude, detailsStr, verifiedDataStatus]
        });
      }

      const responseBody = { success: true, id: mpId, data_status: verifiedDataStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return res.status(201).json(responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user) || user.role === 'STUDENT') return res.status(403).json({ error: 'Role is not authorized to delete map points' });
    const id = req.body?.id || req.query?.id;
    if (!id) return res.status(400).json({ error: 'Map point ID required' });
    const record = await db.execute({ sql: `SELECT school_id FROM map_points WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return res.status(404).json({ error: 'Map point not found' });
    if (user.role !== 'ADMIN' && !await canTeacherAccessSchool(user, record.rows[0].school_id as string)) {
      return res.status(403).json({ error: 'Unauthorized to delete map point' });
    }
    await db.execute({ sql: `DELETE FROM map_points WHERE id = ?`, args: [id] });
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

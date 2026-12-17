import { db } from '../../src/lib/db';
import { getVerifiedDataStatus } from '../../src/server/auth';
import { canTeacherAccessSchool, isUnprivilegedRole } from '../../src/server/dataAuthorization';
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
      return sendError(res, 403, 'Role is not authorized to read map points');
    }
    try {
      const id = req.query?.id;
      let query = 'SELECT mp.* FROM map_points mp';
      const params: any[] = [];
      if (id) {
        const record = await db.execute({ sql: `SELECT school_id FROM map_points WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, 'Map point not found');
        if (user.role !== 'ADMIN' && user.role !== 'STUDENT' && !await canTeacherAccessSchool(user, record.rows[0].school_id as string)) {
          return sendError(res, 403, 'Unauthorized to read map point');
        }
        if (user.role === 'STUDENT' && record.rows[0].school_id !== user.school_id) {
          return sendError(res, 403, 'Unauthorized to read map point');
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
        return sendError(res, 403, 'Role is not authorized to read map points');
      }
      query += query.includes(' WHERE ') ? ` AND ${await demoVisibilityClause('mp')}` : ` WHERE ${await demoVisibilityClause('mp')}`;
      if (id) {
        query += ' AND mp.id = ?';
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, {
        mapPoints: result.rows.map(r => ({
          ...r,
          details: typeof r.details === 'string' ? JSON.parse(r.details as string) : r.details
        }))
      });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'POST') {
    if (isUnprivilegedRole(user) || user.role === 'STUDENT') {
      return sendError(res, 403, 'Role is not authorized to modify map points');
    }
    let reservation: IdempotencyReservation | null = null;
    try {
      const { id, schoolId, activityId, coreId, title, layerType, latitude, longitude, details } = req.body || {};
      const mpId = id || `mp-${Date.now()}`;
      const detailsStr = typeof details === 'object' ? JSON.stringify(details) : (details || '{}');
      const verifiedDataStatus = getVerifiedDataStatus(user);
      if (!verifiedDataStatus) return sendError(res, 400, 'Invalid or unclassified user data status');
      const targetSchoolId = user.role === 'ADMIN' ? (schoolId || user.school_id) : user.school_id;
      if (!targetSchoolId) return sendError(res, 403, 'School scope is required');
      if (schoolId && schoolId !== targetSchoolId) {
        return sendError(res, 403, 'Cannot create or modify map points outside your school scope');
      }
      if (user.role === 'TEACHER' && !await canTeacherAccessSchool(user, targetSchoolId)) {
        return sendError(res, 403, 'Teacher is not authorized for this school');
      }

      const idempotency = await beginIdempotency(req, user, 'research/map-points', req.body || {});
      if (idempotency.kind === 'replay') return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === 'conflict') return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;

      if (id) {
        const existing = await db.execute({
          sql: `SELECT id, school_id FROM map_points WHERE id = ?`,
          args: [id]
        });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, 'Map point not found');
        }
        if (user.role !== 'ADMIN' && existing.rows[0].school_id !== targetSchoolId) {
          await abortIdempotency(reservation);
          return sendError(res, 403, 'Cannot modify map point outside your school scope');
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
      return sendJson(res, 201, responseBody);
    } catch (err: any) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'DELETE') {
    if (isUnprivilegedRole(user) || user.role === 'STUDENT') return sendError(res, 403, 'Role is not authorized to delete map points');
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, 'Map point ID required');
    const record = await db.execute({ sql: `SELECT school_id FROM map_points WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, 'Map point not found');
    if (user.role !== 'ADMIN' && !await canTeacherAccessSchool(user, record.rows[0].school_id as string)) {
      return sendError(res, 403, 'Unauthorized to delete map point');
    }
    await db.execute({ sql: `DELETE FROM map_points WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }

  return sendError(res, 405, 'Method not allowed');
}

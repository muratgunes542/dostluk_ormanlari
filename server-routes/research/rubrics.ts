import { db } from '../../src/lib/db';
import { getVerifiedDataStatus } from '../../src/server/auth';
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
    try {
      if (user.role === 'SCHOOL_ADMIN') {
        return sendError(res, 403, 'School administrator rubric access is not enabled');
      }
      let query = `
        SELECT r.* FROM rubric_scores r
        JOIN students s ON r.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params: any[] = [];

      if (user.role === 'STUDENT') {
        query += ' WHERE r.student_id = ? OR s.user_id = ?';
        params.push(user.id === 'usr-stu-001' ? 'stu-001' : user.id, user.id);
      } else if (user.role === 'TEACHER') {
        query += ' JOIN teachers t ON pg.teacher_id = t.id WHERE t.user_id = ?';
        params.push(user.id);
      } else if (user.role === 'DEMO_VIEWER') {
        query += " WHERE r.data_status = 'DEMO'";
      } else if (user.role !== 'ADMIN') {
        return sendError(res, 403, 'Unauthorized to read rubric scores');
      }
      query += query.includes(' WHERE ') ? ` AND ${await demoVisibilityClause('r')}` : ` WHERE ${await demoVisibilityClause('r')}`;

      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { rubricScores: result.rows });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'POST') {
    if (user.role !== 'ADMIN' && user.role !== 'TEACHER') {
      return sendError(res, 403, 'Unauthorized to save rubric scores');
    }

    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, 'Invalid or unclassified user data status');
    }

    try {
      const { id, studentId, activityId, dimensionId, score, feedback } = req.body || {};

      const numScore = validateScore(score);
      if (numScore === null) {
        return sendError(res, 400, 'Invalid score. Must be an integer between 1 and 4.');
      }

      if (!studentId || !dimensionId || !activityId) {
        return sendError(res, 400, 'studentId, activityId, and dimensionId are required.');
      }

      const rubId = id || `rub-${Date.now()}`;
      const targetId = studentId;

      if (user.role === 'TEACHER') {
        const stuCheck = await db.execute({
          sql: `SELECT s.id FROM students s JOIN project_groups pg ON s.group_id = pg.id JOIN teachers t ON pg.teacher_id = t.id WHERE s.id = ? AND t.user_id = ?`,
          args: [targetId, user.id]
        });
        if (stuCheck.rows.length === 0) {
          return sendError(res, 403, 'Teacher unauthorized to add rubric for student outside their school scope');
        }
      }

      await db.execute({
        sql: `INSERT INTO rubric_scores (id, student_id, activity_id, dimension_id, score, teacher_id, feedback, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [rubId, targetId, activityId, dimensionId, numScore, user.id, feedback || null, verifiedStatus]
      });

      return sendJson(res, 201, { success: true, id: rubId, data_status: verifiedStatus });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  if (req.method === 'PUT' || req.method === 'DELETE') {
    if (user.role !== 'ADMIN' && user.role !== 'TEACHER') {
      return sendError(res, 403, 'Unauthorized to modify rubric scores');
    }

    try {
      const { id, score, feedback } = req.body || req.query || {};
      if (!id) return sendError(res, 400, 'Rubric ID required');

      if (user.role === 'TEACHER') {
        const checkRubric = await db.execute({
          sql: `
            SELECT r.id FROM rubric_scores r
            JOIN students s ON r.student_id = s.id
            JOIN project_groups pg ON s.group_id = pg.id
            JOIN teachers t ON pg.teacher_id = t.id
            WHERE r.id = ? AND t.user_id = ?
          `,
          args: [id, user.id]
        });
        if (checkRubric.rows.length === 0) {
          return sendError(res, 403, 'Teacher unauthorized to modify rubric score outside their school scope');
        }
      }

      if (req.method === 'DELETE') {
        await db.execute({
          sql: `DELETE FROM rubric_scores WHERE id = ?`,
          args: [id]
        });
        return sendJson(res, 200, { success: true });
      }

      const numScore = validateScore(score);
      if (numScore === null) {
        return sendError(res, 400, 'Invalid score. Must be integer between 1 and 4.');
      }

      await db.execute({
        sql: `UPDATE rubric_scores SET score = ?, feedback = ? WHERE id = ?`,
        args: [numScore, feedback || null, id]
      });

      return sendJson(res, 200, { success: true });
    } catch (err: any) {
      return sendError(res, 500, err.message);
    }
  }

  return sendError(res, 405, 'Method not allowed');
}

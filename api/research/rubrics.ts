import { db } from '../../src/lib/db';
import { getSessionUser, getVerifiedDataStatus } from '../../src/server/auth';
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
    try {
      if (user.role === 'SCHOOL_ADMIN') {
        return res.status(403).json({ error: 'School administrator rubric access is not enabled' });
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
        return res.status(403).json({ error: 'Unauthorized to read rubric scores' });
      }
      query += query.includes(' WHERE ') ? ` AND ${await demoVisibilityClause('r')}` : ` WHERE ${await demoVisibilityClause('r')}`;

      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({ rubricScores: result.rows });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (user.role !== 'ADMIN' && user.role !== 'TEACHER') {
      return res.status(403).json({ error: 'Unauthorized to save rubric scores' });
    }

    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return res.status(400).json({ error: 'Invalid or unclassified user data status' });
    }

    try {
      const { id, studentId, activityId, dimensionId, score, feedback } = req.body || {};

      const numScore = Number(score);
      if (isNaN(numScore) || !Number.isInteger(numScore) || numScore < 1 || numScore > 4) {
        return res.status(400).json({ error: 'Invalid score. Must be an integer between 1 and 4.' });
      }

      if (!studentId || !dimensionId || !activityId) {
        return res.status(400).json({ error: 'studentId, activityId, and dimensionId are required.' });
      }

      const rubId = id || `rub-${Date.now()}`;
      const targetId = studentId;

      if (user.role === 'TEACHER') {
        const stuCheck = await db.execute({
          sql: `SELECT s.id FROM students s JOIN project_groups pg ON s.group_id = pg.id JOIN teachers t ON pg.teacher_id = t.id WHERE s.id = ? AND t.user_id = ?`,
          args: [targetId, user.id]
        });
        if (stuCheck.rows.length === 0) {
          return res.status(403).json({ error: 'Teacher unauthorized to add rubric for student outside their school scope' });
        }
      }

      await db.execute({
        sql: `INSERT INTO rubric_scores (id, student_id, activity_id, dimension_id, score, teacher_id, feedback, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [rubId, targetId, activityId, dimensionId, numScore, user.id, feedback || null, verifiedStatus]
      });

      return res.status(201).json({ success: true, id: rubId, data_status: verifiedStatus });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PUT' || req.method === 'DELETE') {
    if (user.role !== 'ADMIN' && user.role !== 'TEACHER') {
      return res.status(403).json({ error: 'Unauthorized to modify rubric scores' });
    }

    try {
      const { id, score, feedback } = req.body || req.query || {};
      if (!id) return res.status(400).json({ error: 'Rubric ID required' });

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
          return res.status(403).json({ error: 'Teacher unauthorized to modify rubric score outside their school scope' });
        }
      }

      if (req.method === 'DELETE') {
        await db.execute({
          sql: `DELETE FROM rubric_scores WHERE id = ?`,
          args: [id]
        });
        return res.status(200).json({ success: true });
      }

      const numScore = Number(score);
      if (isNaN(numScore) || !Number.isInteger(numScore) || numScore < 1 || numScore > 4) {
        return res.status(400).json({ error: 'Invalid score. Must be integer between 1 and 4.' });
      }

      await db.execute({
        sql: `UPDATE rubric_scores SET score = ?, feedback = ? WHERE id = ?`,
        args: [numScore, feedback || null, id]
      });

      return res.status(200).json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

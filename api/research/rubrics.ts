import { db } from '../../src/lib/db';
import { getSessionUser } from '../../src/server/auth';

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
      const result = await db.execute('SELECT * FROM rubric_scores');
      return res.status(200).json({ rubricScores: result.rows });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (user.role === 'DEMO_VIEWER' || user.role === 'STUDENT') {
      return res.status(403).json({ error: 'Unauthorized to save rubric scores' });
    }
    try {
      const { id, studentId, activityId, dimensionId, score, feedback } = req.body || {};
      const rubId = id || `rub-${Date.now()}`;

      await db.execute({
        sql: `INSERT OR REPLACE INTO rubric_scores (id, student_id, activity_id, dimension_id, score, teacher_id, feedback) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [rubId, studentId, activityId || 'act-101', dimensionId, score, user.id, feedback || null]
      });

      return res.status(201).json({ success: true, id: rubId });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

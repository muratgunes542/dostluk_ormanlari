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
      let query = 'SELECT * FROM observations';
      const params: any[] = [];
      if (user.role === 'STUDENT') {
        query += ' WHERE student_id = ?';
        params.push(user.id === 'usr-stu-001' ? 'stu-001' : user.id);
      }
      const result = await db.execute({ sql: query, args: params });
      return res.status(200).json({ observations: result.rows });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (user.role === 'DEMO_VIEWER') {
      return res.status(403).json({ error: 'DEMO_VIEWER cannot modify research data' });
    }
    try {
      const { id, studentId, activityId, coreId, observationText, latitude, longitude, dataStatus } = req.body || {};
      const obsId = id || `obs-${Date.now()}`;
      const sId = studentId || (user.id === 'usr-stu-001' ? 'stu-001' : user.id);

      await db.execute({
        sql: `INSERT OR REPLACE INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [obsId, sId, activityId || 'act-101', coreId || 'core-001', observationText, latitude || 39.93, longitude || 32.85, dataStatus || 'DEMO']
      });

      return res.status(201).json({ success: true, id: obsId });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

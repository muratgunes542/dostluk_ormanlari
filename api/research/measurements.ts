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
      const result = await db.execute('SELECT m.* FROM measurements m JOIN observations o ON m.observation_id = o.id');
      return res.status(200).json({ measurements: result.rows });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (user.role === 'DEMO_VIEWER') {
      return res.status(403).json({ error: 'DEMO_VIEWER cannot modify research data' });
    }
    try {
      const { id, observationId, variableName, value, unit, method, dataStatus } = req.body || {};
      const mId = id || `m-${Date.now()}`;

      await db.execute({
        sql: `INSERT OR REPLACE INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [mId, observationId, variableName, value, unit, method, dataStatus || 'DEMO']
      });

      return res.status(201).json({ success: true, id: mId });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    if (user.role === 'DEMO_VIEWER') {
      return res.status(403).json({ error: 'DEMO_VIEWER cannot modify research data' });
    }
    try {
      const { id } = req.body || req.query || {};
      if (!id) return res.status(400).json({ error: 'Measurement ID required' });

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

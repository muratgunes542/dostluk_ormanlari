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
      const result = await db.execute('SELECT * FROM map_points');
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
    if (user.role === 'DEMO_VIEWER') {
      return res.status(403).json({ error: 'DEMO_VIEWER cannot modify map points' });
    }
    try {
      const { id, schoolId, activityId, coreId, title, layerType, latitude, longitude, details, dataStatus } = req.body || {};
      const mpId = id || `mp-${Date.now()}`;
      const detailsStr = typeof details === 'object' ? JSON.stringify(details) : (details || '{}');

      await db.execute({
        sql: `INSERT OR REPLACE INTO map_points (id, school_id, activity_id, core_id, title, layer_type, latitude, longitude, details, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [mpId, schoolId || user.school_id, activityId || null, coreId || 'core-001', title, layerType || 'TREE', latitude, longitude, detailsStr, dataStatus || 'DEMO']
      });

      return res.status(201).json({ success: true, id: mpId });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

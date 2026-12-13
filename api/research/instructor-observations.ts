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
      const result = await db.execute('SELECT * FROM instructor_observations');
      return res.status(200).json({ instructorObservations: result.rows });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    if (user.role === 'DEMO_VIEWER' || user.role === 'STUDENT') {
      return res.status(403).json({ error: 'Unauthorized to add instructor observations' });
    }
    try {
      const { id, studentId, activityId, dayNumber, participationScore, observationNotes, pedagogicalFlags, dataStatus } = req.body || {};
      const ioId = id || `io-${Date.now()}`;
      const flagsStr = Array.isArray(pedagogicalFlags) ? pedagogicalFlags.join('; ') : (pedagogicalFlags || '');

      await db.execute({
        sql: `INSERT OR REPLACE INTO instructor_observations (id, student_id, teacher_id, activity_id, day_number, participation_score, observation_notes, pedagogical_flags, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [ioId, studentId, user.id, activityId || 'act-101', dayNumber || 1, participationScore || 4, observationNotes, flagsStr, dataStatus || 'DEMO']
      });

      return res.status(201).json({ success: true, id: ioId });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

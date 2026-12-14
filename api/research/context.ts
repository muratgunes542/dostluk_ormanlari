import { db } from '../../src/lib/db';
import { getSessionUser } from '../../src/server/auth';
import {demoVisibilityClause} from '../../src/server/demoEnvironment';

function cookies(header = ''): Record<string, string> {
  return Object.fromEntries(header.split(';').map(part => part.trim().split('=')).filter(pair => pair.length === 2).map(([key, value]) => [key, decodeURIComponent(value)]));
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getSessionUser(cookies(req.headers.cookie || '').dostluk_session);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const schoolVisible=await demoVisibilityClause('s');
  const [school, cores, dimensions] = await Promise.all([
    user.school_id ? db.execute({ sql: `SELECT id,name FROM schools s WHERE id=? AND ${schoolVisible}`, args: [user.school_id] }) : Promise.resolve({ rows: [] }),
    db.execute('SELECT id,code,name FROM cores ORDER BY code'),
    db.execute('SELECT id,code,name,description FROM learning_dimensions ORDER BY code')
  ]);
  return res.status(200).json({ school: school.rows[0] || null, cores: cores.rows, dimensions: dimensions.rows });
}

import { db } from '../../src/lib/db';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';
import { getAuthUser } from '../lib/auth';
import { sendJson, sendError } from '../lib/http';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return sendError(res, 405, 'Method not allowed');
  const user = await getAuthUser(req);
  if (!user) return sendError(res, 401, 'Unauthorized');

  const schoolVisible = await demoVisibilityClause('s');
  const [school, cores, dimensions] = await Promise.all([
    user.school_id ? db.execute({ sql: `SELECT id,name FROM schools s WHERE id=? AND ${schoolVisible}`, args: [user.school_id] }) : Promise.resolve({ rows: [] }),
    db.execute('SELECT id,code,name FROM cores ORDER BY code'),
    db.execute('SELECT id,code,name,description FROM learning_dimensions ORDER BY code')
  ]);
  return sendJson(res, 200, { school: school.rows[0] || null, cores: cores.rows, dimensions: dimensions.rows });
}

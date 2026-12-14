import { db, databaseLabel } from '../src/lib/db';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await db.execute('SELECT 1');

    const fkRes = await db.execute('PRAGMA foreign_keys');
    const fkEnabled = fkRes.rows[0]?.foreign_keys === 1 || fkRes.rows[0]?.[0] === 1;

    const tableRes = await db.execute(`
      SELECT name FROM sqlite_master
      WHERE type='table' AND name IN ('users', 'schools', 'schema_migrations')
    `);
    const tables = tableRes.rows.map(r => r.name);
    const hasRequiredTables = tables.includes('users') && tables.includes('schools');

    let migrationVersion = 'unknown';
    try {
      const migRes = await db.execute('SELECT version FROM schema_migrations ORDER BY applied_at DESC LIMIT 1');
      if (migRes.rows.length > 0) {
        migrationVersion = migRes.rows[0].version as string;
      }
    } catch {
      // ignore if schema_migrations table doesn't exist yet
    }

    if (!hasRequiredTables) {
      return res.status(503).json({
        status: 'degraded',
        database: 'connected',
        schema: 'incomplete',
        timestamp: new Date().toISOString()
      });
    }

    return res.status(200).json({
      status: 'healthy',
      database: 'connected',
      databaseLabel,
      foreignKeys: fkEnabled ? 'active' : 'inactive',
      migrationVersion,
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(500).json({
      status: 'unhealthy',
      error: 'Database connection or health check failed',
      timestamp: new Date().toISOString()
    });
  }
}

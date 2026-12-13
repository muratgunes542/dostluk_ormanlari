import { db } from '../lib/db';
import fs from 'fs';
import path from 'path';

export async function runMigrations() {
  await db.execute('PRAGMA foreign_keys = ON;');

  await db.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const version = '001_initial_schema';

  const check = await db.execute({
    sql: `SELECT 1 FROM schema_migrations WHERE version = ?`,
    args: [version]
  });

  if (check.rows.length > 0) {
    console.log(`Migration ${version} already applied. Skipping.`);
    return;
  }

  const schemaPath = path.resolve(process.cwd(), 'migrations/001_initial_schema.sql');
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Migration file not found at ${schemaPath}`);
  }
  const sql = fs.readFileSync(schemaPath, 'utf8');

  const cleanSql = sql
    .split('\n')
    .map(line => line.trim())
    .filter(line => !line.startsWith('--') && line.length > 0)
    .join('\n');

  const statements = cleanSql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const batchStatements: any[] = statements.map(stmt => ({ sql: stmt, args: [] }));

  batchStatements.push({
    sql: `INSERT INTO schema_migrations (version) VALUES (?)`,
    args: [version]
  });

  try {
    await db.batch(batchStatements, 'write');
    console.log(`Migration ${version} executed and recorded successfully in an atomic transaction.`);
  } catch (err: any) {
    console.error(`Migration ${version} failed and was rolled back automatically:`, err.message);
    throw err;
  }
}

if (process.argv[1] && process.argv[1].endsWith('migrate.ts')) {
  runMigrations().catch(err => {
    console.error('CLI Migration failed:', err);
    process.exit(1);
  });
}

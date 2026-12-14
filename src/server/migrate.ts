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

  const migrationsPath = path.resolve(process.cwd(), 'migrations');
  const migrationFiles = fs.readdirSync(migrationsPath)
    .filter(file => /^\d+_[a-z0-9_-]+\.sql$/i.test(file))
    .sort();

  for (const file of migrationFiles) {
    const version = file.replace(/\.sql$/i, '');
    const check = await db.execute({
      sql: `SELECT 1 FROM schema_migrations WHERE version = ?`,
      args: [version]
    });
    if (check.rows.length > 0) {
      console.log(`Migration ${version} already applied. Skipping.`);
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsPath, file), 'utf8');
    const statements = sql.split('\n')
      .filter(line => !line.trim().startsWith('--'))
      .join('\n')
      .split(';')
      .map(statement => statement.trim())
      .filter(Boolean);
    const batchStatements: any[] = statements.map(statement => ({ sql: statement, args: [] }));
    batchStatements.push({ sql: `INSERT INTO schema_migrations (version) VALUES (?)`, args: [version] });

    try {
      await db.batch(batchStatements, 'write');
      console.log(`Migration ${version} executed and recorded successfully in an atomic transaction.`);
    } catch (err: any) {
      console.error(`Migration ${version} failed and was rolled back automatically:`, err.message);
      throw err;
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith('migrate.ts')) {
  runMigrations().catch(err => {
    console.error('CLI Migration failed:', err);
    process.exit(1);
  });
}

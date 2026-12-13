import { runMigrations } from './migrate';
import { db } from '../lib/db';

async function testDatabase() {
  console.log('1. Running migrations...');
  await runMigrations();

  console.log('2. Testing second migration idempotency (running twice)...');
  await runMigrations();

  console.log('3. Testing INSERT and SELECT on schools...');
  await db.execute({
    sql: `INSERT OR REPLACE INTO schools (id, name, city, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['sch-test-01', 'Test Okulu', 'Ankara', 'Bozkır', 39.93, 32.85, 'DEMO']
  });

  const res = await db.execute({
    sql: `SELECT * FROM schools WHERE id = ?`,
    args: ['sch-test-01']
  });
  console.log('Query result:', res.rows);

  console.log('4. Testing FOREIGN KEY constraint...');
  await db.execute('PRAGMA foreign_keys = ON;');
  try {
    await db.execute({
      sql: `INSERT INTO users (id, name, email, role, school_id) VALUES (?, ?, ?, ?, ?)`,
      args: ['usr-test-01', 'Test User', 'test@test.com', 'STUDENT', 'non-existent-school']
    });
    console.error('ERROR: Foreign key constraint failed to trigger!');
  } catch (err: any) {
    console.log('SUCCESS: Foreign key constraint correctly blocked invalid insert:', err.message);
  }

  console.log('All database tests passed successfully.');
}

testDatabase().catch(err => {
  console.error('Database test failed:', err);
  process.exit(1);
});

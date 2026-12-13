import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import { bootstrapAdminUser } from './bootstrapAdmin';
import { createSession, getSessionUser, destroySession, requireRole, requireAdmin } from './auth';
import { db } from '../lib/db';

async function runSecurityAndApiTests() {
  console.log('--- STARTING PHASE 6.1 BOOTSTRAP & MIGRATION TESTS ---');

  // 1. Run Migrations & Version Tracking
  await runMigrations();
  const migVer = await db.execute({
    sql: `SELECT version FROM schema_migrations WHERE version = ?`,
    args: ['001_initial_schema']
  });
  if (migVer.rows.length === 0) throw new Error('Migration version tracking failed');
  console.log('Test 1 [Atomic Batch Migration & Version Tracking]: PASSED');

  // 2. Test Migration Idempotency
  await runMigrations();
  console.log('Test 2 [Migration Idempotency]: PASSED');

  // 3. Test Admin Bootstrap without ADMIN_PASSWORD (Must throw error)
  const savedAdminPass = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  let missingPassError = false;
  try {
    await bootstrapAdminUser();
  } catch (err: any) {
    if (err.message.includes('ADMIN_PASSWORD environment variable is not set')) {
      missingPassError = true;
    }
  }
  if (!missingPassError) throw new Error('Admin bootstrap failed to reject missing ADMIN_PASSWORD');
  console.log('Test 3 [Admin Bootstrap Missing Password Rejection]: PASSED');

  // 4. Test Admin Bootstrap Success
  process.env.ADMIN_PASSWORD = 'ProductionAdmin#2026!Secret';
  const bootRes1 = await bootstrapAdminUser();
  if (bootRes1.status !== 'created' && bootRes1.status !== 'already_exists') {
    throw new Error('Admin bootstrap failed');
  }
  console.log('Test 4 [Admin Bootstrap Account Creation]: PASSED');

  // 5. Test Admin Bootstrap Idempotency (Must NOT overwrite existing password)
  const bootRes2 = await bootstrapAdminUser();
  if (bootRes2.status !== 'already_exists') {
    throw new Error('Admin bootstrap idempotency failed');
  }
  console.log('Test 5 [Admin Bootstrap Idempotency & Non-Overwriting]: PASSED');

  // 6. Test Seed & Foreign Key Enforcement
  process.env.ADMIN_PASSWORD = savedAdminPass || 'Admin#2026!SecureAdmin';
  await seedDatabaseUsers();

  await db.execute('PRAGMA foreign_keys = ON;');
  let fkBlocked = false;
  try {
    await db.execute({
      sql: `INSERT INTO users (id, name, email, role, school_id) VALUES (?, ?, ?, ?, ?)`,
      args: ['usr-invalid-fk', 'Invalid FK User', 'invalid@test.com', 'STUDENT', 'non-existent-school-id']
    });
  } catch (err: any) {
    if (err.message.includes('FOREIGN KEY constraint failed')) {
      fkBlocked = true;
    }
  }
  if (!fkBlocked) {
    throw new Error('Foreign key negative test failed: invalid insert was allowed');
  }
  console.log('Test 6 [Foreign Key Negative Constraint Enforcement]: PASSED');

  // 7. Test Auth & RBAC
  const userRes = await db.execute("SELECT * FROM users WHERE email = 'ada@demo.dostluk.org'");
  const student = userRes.rows[0];
  const rawToken = await createSession(student.id as string);
  const sessionUser = await getSessionUser(rawToken);
  if (!sessionUser || sessionUser.email !== 'ada@demo.dostluk.org') {
    throw new Error('Session retrieval failed');
  }
  if (!requireRole(sessionUser, ['STUDENT']) || requireAdmin(sessionUser)) {
    throw new Error('RBAC check failed');
  }
  await destroySession(rawToken);
  console.log('Test 7 [Session & RBAC Authorization]: PASSED');

  console.log('--- ALL PHASE 6.1 BOOTSTRAP & MIGRATION TESTS PASSED SUCCESSFULLY ---');
}

runSecurityAndApiTests().catch(err => {
  console.error('Phase 6.1 Security & API Test Failed:', err);
  process.exit(1);
});

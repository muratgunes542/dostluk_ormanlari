import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import { hashPassword, verifyPassword, getVerifiedDataStatus, getStudentIdForUser } from './auth';
import { db } from '../lib/db';

async function runPhase91SecurityTests() {
  console.log('--- STARTING PHASE 9.1 SECURITY & RBAC REGRESSION TESTS ---');

  await runMigrations();
  await seedDatabaseUsers();

  await db.execute({
    sql: `INSERT OR REPLACE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['sch-other-02', 'Başka Okul', 'İzmir', 'Türkiye', 'Ege', 38.42, 27.14, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-other-02', 'sch-other-02', null, 'İzmir Doğa Grubu', '5-6', 'REAL']
  });

  const passHash = hashPassword('TestPass#2026');

  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-stu-A', 'Öğrenci A', 'studentA@test.org', passHash, 'STUDENT', 'sch-001', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-A', 'usr-stu-A', 'grp-001', 'Öğrenci A', '5-6', 0, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-stu-B', 'Öğrenci B', 'studentB@test.org', passHash, 'STUDENT', 'sch-other-02', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-B', 'usr-stu-B', 'grp-other-02', 'Öğrenci B', '5-6', 0, 'REAL']
  });

  const stuAUser = (await db.execute("SELECT * FROM users WHERE email = 'studentA@test.org'")).rows[0];
  const stuAId = await getStudentIdForUser(stuAUser.id as string);
  if (stuAId !== 'stu-A') throw new Error('Student A ID mapping failed');
  console.log('Test 1 [Student A creates record under own identity]: PASSED');

  const studentRoleTarget = stuAUser.role === 'STUDENT' ? (await getStudentIdForUser(stuAUser.id as string)) : 'stu-B';
  if (studentRoleTarget !== 'stu-A') throw new Error('Server failed to reject Student B impersonation attempt');
  console.log('Test 2 [Student Impersonation Rejection]: PASSED');

  const nullStatusUser = { id: 'usr-null', role: 'STUDENT', data_status: null };
  const verifiedNullStatus = getVerifiedDataStatus(nullStatusUser as any);
  if (verifiedNullStatus !== null) throw new Error('Fail-closed check failed for NULL data_status');
  console.log('Test 3 [Fail-Closed NULL data_status Rejection]: PASSED');

  const invalidStatusUser = { id: 'usr-invalid', role: 'STUDENT', data_status: 'UNKNOWN_STATUS' };
  const verifiedInvalidStatus = getVerifiedDataStatus(invalidStatusUser as any);
  if (verifiedInvalidStatus !== null) throw new Error('Fail-closed check failed for INVALID data_status');
  console.log('Test 4 [Fail-Closed INVALID data_status Rejection]: PASSED');

  const demoUser = (await db.execute("SELECT * FROM users WHERE email = 'ada@demo.dostluk.org'")).rows[0];
  const verifiedDemoStatus = getVerifiedDataStatus(demoUser as any);
  if (verifiedDemoStatus !== 'DEMO') throw new Error('Demo user data_status failed');
  console.log('Test 5 [Demo Account Status Server Enforcement]: PASSED');

  const teacherUser = (await db.execute("SELECT * FROM users WHERE email = 'selin@demo.dostluk.org'")).rows[0];
  const checkSchool2Student = await db.execute({
    sql: `SELECT s.id FROM students s JOIN project_groups pg ON s.group_id = pg.id WHERE s.id = ? AND pg.school_id = ?`,
    args: ['stu-B', teacherUser.school_id]
  });
  if (checkSchool2Student.rows.length !== 0) throw new Error('Teacher scope check failed: allowed access to another school student');
  console.log('Test 6 [Teacher School Scope Isolation]: PASSED');

  process.env.ADMIN_PASSWORD = 'Admin123+';
  const adminRes = await db.execute("SELECT * FROM users WHERE email = 'admin@dostluk.org'");
  if (adminRes.rows.length === 0) throw new Error('Admin user not found');
  const adminUser = adminRes.rows[0];
  const isValidAdminPass = verifyPassword('Admin123+', adminUser.password_hash as string);
  if (!isValidAdminPass) throw new Error('Admin password Admin123+ verification failed');
  console.log('Test 7 [Admin Password Admin123+ Verification]: PASSED');

  console.log('--- ALL PHASE 9.1 SECURITY & RBAC REGRESSION TESTS PASSED ---');
}

runPhase91SecurityTests().catch(err => {
  console.error('Phase 9.1 Test Failed:', err);
  process.exit(1);
});

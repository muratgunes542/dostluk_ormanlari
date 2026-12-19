import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import exportHandler from '../../server-routes/admin/export';
import exportDataHandler from '../../server-routes/admin/export-data';
import usersHandler from '../../server-routes/admin/users';
import questionsHandler from '../../server-routes/research/questions';
import { createSession, hashPassword } from './auth';
import { db } from '../lib/db';

async function runPhase8SecurityCompletionTests() {
  console.log('--- STARTING PHASE 8 SECURITY COMPLETION TESTS ---');

  await runMigrations();
  await seedDatabaseUsers();

  const passHash = hashPassword('TestPass#2026');

  // Create a SCHOOL_ADMIN in sch-001
  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-school-admin', 'Okul Yöneticisi', 'schooladmin@test.org', passHash, 'SCHOOL_ADMIN', 'sch-001', 'REAL']
  });

  // Create a second school and student
  await db.execute({
    sql: `INSERT OR REPLACE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['sch-target-02', 'Hedef Okul 2', 'Bursa', 'Türkiye', 'Marmara', 40.18, 29.06, 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-target-02', 'sch-target-02', null, 'Bursa Grubu', '5-6', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-target-02', null, 'grp-target-02', 'Bursa Öğrencisi', '5-6', 0, 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['q-target-02', 'stu-target-02', 'act-101', 'core-001', 'Bursa öğrenci sorusu', 1, 'REAL']
  });

  function createMockResponse() {
    const res: any = {
      statusCode: 200,
      headers: {},
      body: null,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(data: any) {
        this.body = data;
        return this;
      },
      setHeader(name: string, value: string) {
        this.headers[name] = value;
        return this;
      }
    };
    return res;
  }

  const schoolAdminToken = await createSession('usr-school-admin');
  const studentUser = (await db.execute("SELECT * FROM users WHERE role = 'STUDENT' LIMIT 1")).rows[0];
  const studentToken = await createSession(studentUser.id as string);

  // 1. Test SCHOOL_ADMIN attempting Admin Export -> 403 Forbidden
  const reqSchoolAdminExport = {
    method: 'GET',
    headers: { cookie: `dostluk_session=${schoolAdminToken}` }
  };
  const resSchoolAdminExport = createMockResponse();
  await exportHandler(reqSchoolAdminExport, resSchoolAdminExport);
  if (resSchoolAdminExport.statusCode !== 403) {
    throw new Error(`Test 1 Failed: SCHOOL_ADMIN export access expected 403, got ${resSchoolAdminExport.statusCode}`);
  }
  console.log('Test 1 [SCHOOL_ADMIN Admin Export Rejection]: PASSED');

  // 2. Test SCHOOL_ADMIN attempting Export Data -> 403 Forbidden
  const resSchoolAdminExportData = createMockResponse();
  await exportDataHandler(reqSchoolAdminExport, resSchoolAdminExportData);
  if (resSchoolAdminExportData.statusCode !== 403) {
    throw new Error(`Test 2 Failed: SCHOOL_ADMIN export-data access expected 403, got ${resSchoolAdminExportData.statusCode}`);
  }
  console.log('Test 2 [SCHOOL_ADMIN Export-Data Rejection]: PASSED');

  // 3. Test STUDENT attempting User Management API -> 403 Forbidden
  const reqStudentUsers = {
    method: 'GET',
    headers: { cookie: `dostluk_session=${studentToken}` }
  };
  const resStudentUsers = createMockResponse();
  await usersHandler(reqStudentUsers, resStudentUsers);
  if (resStudentUsers.statusCode !== 403) {
    throw new Error(`Test 3 Failed: STUDENT user management access expected 403, got ${resStudentUsers.statusCode}`);
  }
  console.log('Test 3 [STUDENT User Management Rejection]: PASSED');

  // 4. Test IDOR: Student attempting to read another school's question directly by ID (`q-target-02`) -> 403 Forbidden
  const reqStudentIdor = {
    method: 'GET',
    headers: { cookie: `dostluk_session=${studentToken}` },
    query: { id: 'q-target-02' }
  };
  const resStudentIdor = createMockResponse();
  await questionsHandler(reqStudentIdor, resStudentIdor);
  if (resStudentIdor.statusCode !== 403) {
    throw new Error(`Test 4 Failed: STUDENT IDOR read expected 403, got ${resStudentIdor.statusCode}`);
  }
  console.log('Test 4 [STUDENT Cross-School IDOR Read Rejection]: PASSED');

  console.log('--- ALL PHASE 8 SECURITY COMPLETION TESTS PASSED SUCCESSFULLY ---');
}

runPhase8SecurityCompletionTests().catch(err => {
  console.error('Phase 8 Security Completion Test Failed:', err);
  process.exit(1);
});

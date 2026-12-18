import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import rubricsHandler from '../../server-routes/research/rubrics';
import questionsHandler from '../../server-routes/research/questions';
import exportHandler from '../../server-routes/admin/export';
import { createSession, hashPassword } from './auth';
import { db } from '../lib/db';

async function runIntegratedSecurityTests() {
  console.log('--- STARTING TEST 9.8: INTEGRATED SECURITY & DATA INTEGRITY TESTS ---');

  await runMigrations();
  await seedDatabaseUsers();

  const passHash = hashPassword('TeacherPass#2026');

  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-tea-1', 'Öğretmen Bir', 'teacher1@sch001.org', passHash, 'TEACHER', 'sch-001', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO teachers (id, user_id, branch, role, data_status) VALUES (?, ?, ?, ?, ?)`,
    args: ['tch-1', 'usr-tea-1', 'Fen', 'Lead', 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-tea-2', 'Öğretmen İki', 'teacher2@sch001.org', passHash, 'TEACHER', 'sch-001', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO teachers (id, user_id, branch, role, data_status) VALUES (?, ?, ?, ?, ?)`,
    args: ['tch-2', 'usr-tea-2', 'Biyoloji', 'Teacher', 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-tea-1', 'sch-001', 'tch-1', 'Grup Bir (Öğretmen 1)', '5-6', 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-tea-2', 'sch-001', 'tch-2', 'Grup İki (Öğretmen 2)', '7-8', 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-grp-1', null, 'grp-tea-1', 'Öğrenci 1', '5-6', 0, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-grp-2', null, 'grp-tea-2', 'Öğrenci 2', '7-8', 0, 'REAL']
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

  const tokenTea1 = await createSession('usr-tea-1');

  console.log('Test 1 [Same-School Teacher & Group Ownership Setup]: COMPLETED');

  const reqValidRubric = {
    method: 'POST',
    headers: { cookie: `dostluk_session=${tokenTea1}` },
    body: { id: 'rub-int-1', studentId: 'stu-grp-1', activityId: 'act-101', dimensionId: 'dim-1', score: 3, feedback: 'İyi çalışma' }
  };
  const resValidRubric = createMockResponse();
  await rubricsHandler(reqValidRubric, resValidRubric);
  if (resValidRubric.statusCode !== 201) {
    throw new Error(`Score Integrity Test Failed: Expected 201, got ${resValidRubric.statusCode}`);
  }
  console.log('Test 2 [Rubric Score Integrity & Valid Creation]: PASSED');

  const reqNoAuth = {
    method: 'GET',
    headers: { cookie: '' }
  };
  const resNoAuth = createMockResponse();
  await questionsHandler(reqNoAuth, resNoAuth);
  if (resNoAuth.statusCode !== 401) {
    throw new Error('Session Security Test Failed: Unauthenticated request was not rejected with 401');
  }
  console.log('Test 3 [Unauthenticated Request Rejection]: PASSED');

  const adminUser = (await db.execute("SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1")).rows[0];
  const adminToken = await createSession(adminUser.id as string);
  const reqExport = {
    method: 'GET',
    headers: { cookie: `dostluk_session=${adminToken}` }
  };
  const resExport = createMockResponse();
  await exportHandler(reqExport, resExport);
  if (resExport.statusCode !== 200 || !resExport.body?.success) {
    throw new Error('Export Anonymization Test Failed');
  }
  const csv = resExport.body.csv as string;
  if (csv.includes('Öğrenci 1') || csv.includes('teacher1@sch001.org') || csv.includes('usr-tea-1')) {
    throw new Error('Export PII Leakage Detected: Names or emails found in CSV');
  }
  console.log('Test 4 [Integrated Export Anonymization & PII Protection]: PASSED');

  console.log('--- ALL TEST 9.8 INTEGRATED SECURITY TESTS PASSED SUCCESSFULLY ---');
}

runIntegratedSecurityTests().catch(err => {
  console.error('Integrated Security Test Failed:', err);
  process.exit(1);
});

import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import rubricsHandler from '../../server-routes/research/rubrics';
import { createSession, hashPassword } from './auth';
import { db } from '../lib/db';

async function runRubricSecurityTests() {
  console.log('--- STARTING TEST 9.7: RUBRIC EVALUATION & SCORE SECURITY TESTS ---');

  await runMigrations();
  await seedDatabaseUsers();

  // Setup School 2 and Teacher 2 for cross-school isolation tests
  await db.execute({
    sql: `INSERT OR REPLACE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['sch-school-2', 'İkinci Okul', 'İzmir', 'Türkiye', 'Ege', 38.42, 27.14, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-school-2', 'sch-school-2', null, 'İzmir Grubu', '5-6', 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-school-2', null, 'grp-school-2', 'İzmir Öğrencisi', '5-6', 0, 'REAL']
  });

  const passHash = hashPassword('TestPass#2026');
  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-teacher-2', 'Öğretmen İkinci', 'teacher2@test.org', passHash, 'TEACHER', 'sch-school-2', 'REAL']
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

  // Get Teacher 1 (Selin Öğretmen, School 1) and Teacher 2 (School 2)
  const teacher1 = (await db.execute("SELECT * FROM users WHERE email = 'selin@demo.dostluk.org'")).rows[0];
  const teacher2 = (await db.execute("SELECT * FROM users WHERE email = 'teacher2@test.org'")).rows[0];

  const token1 = await createSession(teacher1.id as string);
  const token2 = await createSession(teacher2.id as string);

  // 1. Test Unauthenticated Rubric POST (401)
  const reqUnauth = {
    method: 'POST',
    headers: { cookie: '' },
    body: { studentId: 'stu-001', activityId: 'act-101', dimensionId: 'dim-1', score: 3 }
  };
  const resUnauth = createMockResponse();
  await rubricsHandler(reqUnauth, resUnauth);
  if (resUnauth.statusCode !== 401) {
    throw new Error(`Test 1 Failed: Expected 401 for unauthenticated rubric POST, got ${resUnauth.statusCode}`);
  }
  console.log('Test 1 [Unauthenticated Rubric POST Rejection]: PASSED');

  // 2. Test Student Rubric POST (403)
  const studentUser = (await db.execute("SELECT * FROM users WHERE role = 'STUDENT' LIMIT 1")).rows[0];
  const tokenStudent = await createSession(studentUser.id as string);
  const reqStudent = {
    method: 'POST',
    headers: { cookie: `dostluk_session=${tokenStudent}` },
    body: { studentId: 'stu-001', activityId: 'act-101', dimensionId: 'dim-1', score: 3 }
  };
  const resStudent = createMockResponse();
  await rubricsHandler(reqStudent, resStudent);
  if (resStudent.statusCode !== 403) {
    throw new Error(`Test 2 Failed: Expected 403 for student rubric POST, got ${resStudent.statusCode}`);
  }
  console.log('Test 2 [Student Rubric POST Rejection]: PASSED');

  // 3. Score Validation: Out of range score (score = 5 or score = 0) -> 400
  const reqInvalidScore = {
    method: 'POST',
    headers: { cookie: `dostluk_session=${token1}` },
    body: { studentId: 'stu-001', activityId: 'act-101', dimensionId: 'dim-1', score: 5 }
  };
  const resInvalidScore = createMockResponse();
  await rubricsHandler(reqInvalidScore, resInvalidScore);
  if (resInvalidScore.statusCode !== 400) {
    throw new Error(`Test 3 Failed: Expected 400 for out-of-range score 5, got ${resInvalidScore.statusCode}`);
  }
  console.log('Test 3 [Out-of-Range Score Validation Rejection]: PASSED');

  // 4. Score Validation: Negative score (score = -1) -> 400
  const reqNegScore = {
    method: 'POST',
    headers: { cookie: `dostluk_session=${token1}` },
    body: { studentId: 'stu-001', activityId: 'act-101', dimensionId: 'dim-1', score: -1 }
  };
  const resNegScore = createMockResponse();
  await rubricsHandler(reqNegScore, resNegScore);
  if (resNegScore.statusCode !== 400) {
    throw new Error(`Test 4 Failed: Expected 400 for negative score -1, got ${resNegScore.statusCode}`);
  }
  console.log('Test 4 [Negative Score Validation Rejection]: PASSED');

  // 5. Teacher 1 creates valid rubric score for Student in School 1 (stu-001) -> 201
  const reqValidCreate = {
    method: 'POST',
    headers: { cookie: `dostluk_session=${token1}` },
    body: { id: 'rub-test-97-1', studentId: 'stu-001', activityId: 'act-101', dimensionId: 'dim-1', score: 4, feedback: 'Harika gözlem' }
  };
  const resValidCreate = createMockResponse();
  await rubricsHandler(reqValidCreate, resValidCreate);
  if (resValidCreate.statusCode !== 201) {
    throw new Error(`Test 5 Failed: Expected 201 for valid rubric create, got ${resValidCreate.statusCode}`);
  }
  console.log('Test 5 [Authorized Teacher Rubric Creation]: PASSED');

  // 6. Teacher 2 (School 2) attempts to update/delete rubric belonging to School 1 -> 403
  const reqCrossUpdate = {
    method: 'PUT',
    headers: { cookie: `dostluk_session=${token2}` },
    body: { id: 'rub-test-97-1', score: 2, feedback: 'Yetkisiz güncelleme denemesi' }
  };
  const resCrossUpdate = createMockResponse();
  await rubricsHandler(reqCrossUpdate, resCrossUpdate);
  if (resCrossUpdate.statusCode !== 403) {
    throw new Error(`Test 6 Failed: Expected 403 for cross-school rubric update, got ${resCrossUpdate.statusCode}`);
  }
  console.log('Test 6 [Cross-School Rubric Update Isolation]: PASSED');

  // 7. Teacher 1 updates their own rubric score -> 200
  const reqValidUpdate = {
    method: 'PUT',
    headers: { cookie: `dostluk_session=${token1}` },
    body: { id: 'rub-test-97-1', score: 3, feedback: 'Güncellenmiş geri bildirim' }
  };
  const resValidUpdate = createMockResponse();
  await rubricsHandler(reqValidUpdate, resValidUpdate);
  if (resValidUpdate.statusCode !== 200) {
    throw new Error(`Test 7 Failed: Expected 200 for valid rubric update, got ${resValidUpdate.statusCode}`);
  }
  console.log('Test 7 [Authorized Teacher Rubric Update]: PASSED');

  // 8. Teacher 1 deletes their rubric score -> 200
  const reqValidDelete = {
    method: 'DELETE',
    headers: { cookie: `dostluk_session=${token1}` },
    body: { id: 'rub-test-97-1' }
  };
  const resValidDelete = createMockResponse();
  await rubricsHandler(reqValidDelete, resValidDelete);
  if (resValidDelete.statusCode !== 200) {
    throw new Error(`Test 8 Failed: Expected 200 for valid rubric delete, got ${resValidDelete.statusCode}`);
  }
  console.log('Test 8 [Authorized Teacher Rubric Deletion]: PASSED');

  console.log('--- ALL TEST 9.7 RUBRIC SECURITY TESTS PASSED SUCCESSFULLY ---');
}

runRubricSecurityTests().catch(err => {
  console.error('Rubric Security Test Failed:', err);
  process.exit(1);
});

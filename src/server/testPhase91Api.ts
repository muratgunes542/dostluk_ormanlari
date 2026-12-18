import fs from 'fs';
import os from 'os';
import path from 'path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dostluk-security-'));
const tempDb = path.join(tempDir, 'phase91.db');
process.env.TURSO_DATABASE_URL = `file:${tempDb}`;
process.env.NODE_ENV = 'test';

function mockResponse() {
  const res: any = { statusCode: 200, body: null, headers: {}, status(code: number) { this.statusCode = code; return this; }, json(body: any) { this.body = body; return this; }, setHeader(name: string, value: string) { this.headers[name] = value; return this; } };
  return res;
}

async function main() {
  const [migrateMod, dbMod, auth, questions, observations, reflections, measurements, mapPoints, rubrics, instructor] = await Promise.all([
    import('./migrate'),
    import('../lib/db'),
    import('./auth'),
    import('../../server-routes/research/questions'),
    import('../../server-routes/research/observations'),
    import('../../server-routes/research/reflections'),
    import('../../server-routes/research/measurements'),
    import('../../server-routes/research/map-points'),
    import('../../server-routes/research/rubrics'),
    import('../../server-routes/research/instructor-observations')
  ]);
  const { runMigrations } = migrateMod;
  const { db } = dbMod;

  await runMigrations();
  const schools = [
    ['sch-a', 'A Okulu'], ['sch-b', 'B Okulu']
  ];
  for (const [id, name] of schools) {
    await db.execute({ sql: `INSERT INTO schools (id,name,city,country,ecological_region,latitude,longitude,data_status) VALUES (?,?,?,?,?,?,?,?)`, args: [id, name, 'Test', 'Türkiye', 'Test', 39.9, 32.8, 'TEST'] });
  }

  const users = [
    ['usr-teacher-a1', 'Teacher A1', 'teacher-a1@test.local', 'TEACHER', 'sch-a'],
    ['usr-teacher-a2', 'Teacher A2', 'teacher-a2@test.local', 'TEACHER', 'sch-a'],
    ['usr-teacher-b', 'Teacher B', 'teacher-b@test.local', 'TEACHER', 'sch-b'],
    ['usr-stu-a1', 'Student A1', 'student-a1@test.local', 'STUDENT', 'sch-a'],
    ['usr-stu-a2', 'Student A2', 'student-a2@test.local', 'STUDENT', 'sch-a'],
    ['usr-stu-b', 'Student B', 'student-b@test.local', 'STUDENT', 'sch-b'],
    ['usr-admin', 'Admin', 'admin@test.local', 'ADMIN', 'sch-a'],
    ['usr-demo', 'Demo', 'demo@test.local', 'DEMO_VIEWER', 'sch-a'],
    ['usr-school-admin', 'School Admin', 'school-admin@test.local', 'SCHOOL_ADMIN', 'sch-a']
  ];
  for (const [id, name, email, role, school] of users) {
    await db.execute({
      sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,data_status) VALUES (?,?,?,?,?,?,?)`,
      args: [id, name, email, auth.hashPassword('Test123!'), role, school, 'TEST']
    });
  }
  await db.execute({ sql: `INSERT INTO teachers (id,user_id,branch,role,data_status) VALUES (?,?,?,?,?)`, args: ['tea-a1', 'usr-teacher-a1', 'Test', 'teacher', 'TEST'] });
  await db.execute({ sql: `INSERT INTO teachers (id,user_id,branch,role,data_status) VALUES (?,?,?,?,?)`, args: ['tea-a2', 'usr-teacher-a2', 'Test', 'teacher', 'TEST'] });
  await db.execute({ sql: `INSERT INTO teachers (id,user_id,branch,role,data_status) VALUES (?,?,?,?,?)`, args: ['tea-b', 'usr-teacher-b', 'Test', 'teacher', 'TEST'] });
  await db.execute({ sql: `INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status) VALUES (?,?,?,?,?,?)`, args: ['grp-a1', 'sch-a', 'tea-a1', 'A1', '5-6', 'TEST'] });
  await db.execute({ sql: `INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status) VALUES (?,?,?,?,?,?)`, args: ['grp-a2', 'sch-a', 'tea-a2', 'A2', '5-6', 'TEST'] });
  await db.execute({ sql: `INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status) VALUES (?,?,?,?,?,?)`, args: ['grp-b', 'sch-b', 'tea-b', 'B', '5-6', 'TEST'] });
  await db.execute({ sql: `INSERT INTO students (id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES (?,?,?,?,?,?,?)`, args: ['stu-a1', 'usr-stu-a1', 'grp-a1', 'A1', '5-6', 0, 'TEST'] });
  await db.execute({ sql: `INSERT INTO students (id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES (?,?,?,?,?,?,?)`, args: ['stu-a2', 'usr-stu-a2', 'grp-a2', 'A2', '5-6', 0, 'TEST'] });
  await db.execute({ sql: `INSERT INTO students (id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES (?,?,?,?,?,?,?)`, args: ['stu-b', 'usr-stu-b', 'grp-b', 'B', '5-6', 0, 'TEST'] });

  await db.execute({ sql: `INSERT INTO cores (id,code,name,description,central_question,icon_name) VALUES (?,?,?,?,?,?)`, args: ['core-1', 'C1', 'Core', 'Core', 'Core?', 'leaf'] });
  await db.execute({ sql: `INSERT INTO activities (id,code,core_id,name,description,objective,level,duration_minutes,location,initial_curiosity,safety_notes,nature_ethics,backpack_items,day_number,data_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, args: ['act-1', 'A1', 'core-1', 'Act', 'Act', 'Act', '5-6', 30, 'Field', 'Why?', 'Safe', 'Ethics', '[]', 1, 'TEST'] });
  await db.execute({ sql: `INSERT INTO learning_dimensions (id,code,name,description) VALUES (?,?,?,?)`, args: ['dim-1', 'D1', 'Dim', 'Dim'] });
  await db.execute({ sql: `INSERT INTO observations (id,student_id,activity_id,core_id,observation_text,data_status) VALUES (?,?,?,?,?,?)`, args: ['obs-a1', 'stu-a1', 'act-1', 'core-1', 'Observation', 'TEST'] });
  await db.execute({ sql: `INSERT INTO observations (id,student_id,activity_id,core_id,observation_text,data_status) VALUES (?,?,?,?,?,?)`, args: ['obs-a2', 'stu-a2', 'act-1', 'core-1', 'Other', 'TEST'] });
  await db.execute({ sql: `INSERT INTO questions (id,student_id,activity_id,core_id,question_text,day_number,data_status) VALUES (?,?,?,?,?,?,?)`, args: ['q-a1', 'stu-a1', 'act-1', 'core-1', 'Question', 1, 'TEST'] });
  await db.execute({ sql: `INSERT INTO map_points (id,school_id,core_id,title,layer_type,latitude,longitude,details,data_status) VALUES (?,?,?,?,?,?,?,?,?)`, args: ['mp-a1', 'sch-a', 'core-1', 'A point', 'TREE', 39.9, 32.8, '{}', 'TEST'] });
  await db.execute({ sql: `INSERT INTO map_points (id,school_id,core_id,title,layer_type,latitude,longitude,details,data_status) VALUES (?,?,?,?,?,?,?,?,?)`, args: ['mp-b', 'sch-b', 'core-1', 'B point', 'TREE', 38.4, 27.1, '{}', 'TEST'] });

  const tokens: Record<string, string> = {};
  for (const [id] of users) tokens[id] = await auth.createSession(id);
  const cookie = (id: string) => `dostluk_session=${tokens[id]}`;

  function expect(name: string, actual: number, expected: number) {
    if (actual !== expected) throw new Error(`${name}: expected ${expected}, got ${actual}`);
    console.log(`PASS: ${name}`);
  }
  async function call(handler: any, userId: string, method: string, body: any = {}, query: any = {}) {
    const res = mockResponse();
    await handler({ method, headers: { cookie: cookie(userId) }, body, query }, res);
    return res;
  }

  let res = await call(questions.default, 'usr-teacher-a1', 'GET', {}, { id: 'q-a1' });
  expect("Authorized teacher reads own group question", res.statusCode, 200);
  res = await call(questions.default, 'usr-teacher-a2', 'GET', {}, { id: 'q-a1' });
  expect('Other teacher cannot read another group question', res.statusCode, 403);
  res = await call(questions.default, 'usr-teacher-b', 'GET', {}, { id: 'q-a1' });
  expect('Other school teacher cannot read question', res.statusCode, 403);

  res = await call(questions.default, 'usr-teacher-a1', 'POST', { id: 'q-a1', studentId: 'stu-a2', questionText: 'Hijack', role: 'ADMIN', schoolId: 'sch-b' });
  expect('Known question ID cannot be reassigned to another group', res.statusCode, 403);
  res = await call(observations.default, 'usr-stu-a1', 'POST', { id: 'obs-a2', studentId: 'stu-a2', activityId: 'act-1', coreId: 'core-1', observationText: 'Hijack' });
  expect('Student cannot create data for another student', res.statusCode, 403);
  res = await call(measurements.default, 'usr-stu-a1', 'POST', { observationId: 'obs-a2', variableName: 'x', value: 1, unit: 'u', method: 'm', schoolId: 'sch-b' });
  expect("Student cannot create measurement on another student's observation", res.statusCode, 403);
  res = await call(measurements.default, 'usr-teacher-a1', 'DELETE', { id: 'm-missing' });
  expect('Unauthorized known measurement delete ID is denied or missing', res.statusCode, 404);

  res = await call(mapPoints.default, 'usr-teacher-b', 'POST', { id: 'mp-a1', schoolId: 'sch-a', title: 'Hijack' });
  expect("Other school teacher cannot update another school's map point", res.statusCode, 403);
  res = await call(mapPoints.default, 'usr-teacher-a1', 'POST', { id: 'mp-b', schoolId: 'sch-b', title: 'Hijack' });
  expect('Fake schoolId cannot cross school map isolation', res.statusCode, 403);
  res = await call(mapPoints.default, 'usr-demo', 'GET');
  expect('Demo viewer is denied unscoped map data', res.statusCode, 403);
  res = await call(rubrics.default, 'usr-school-admin', 'GET');
  expect('Undefined school admin role is denied rubric data', res.statusCode, 403);

  res = await call(instructor.default, 'usr-teacher-a2', 'POST', { studentId: 'stu-a1', dayNumber: 1, participationScore: 4, observationNotes: 'No' });
  expect('Other group teacher cannot add instructor observation', res.statusCode, 403);
  res = await call(rubrics.default, 'usr-teacher-a1', 'POST', { studentId: 'stu-a2', activityId: 'act-1', dimensionId: 'dim-1', score: 4 });
  expect('Teacher cannot add rubric for another group', res.statusCode, 403);
  res = await call(questions.default, 'usr-admin', 'POST', { studentId: 'stu-b', coreId: 'core-1', activityId: 'act-1', questionText: 'Admin question' });
  if (res.statusCode !== 201) console.error('ADMIN question response:', res.body);
  expect('ADMIN can create cross-school research data', res.statusCode, 201);

  res = await call(reflections.default, 'usr-stu-a1', 'GET', {}, { id: 'missing' });
  expect('Missing known reflection ID returns not found', res.statusCode, 404);

  db.close();
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // Windows may keep the SQLite file open briefly; the OS temp cleanup is sufficient.
  }
  console.log('--- TEST 9.1 / 9.2 API ISOLATION TESTS PASSED ---');
}

main().catch(err => {
  console.error('TEST 9.1 / 9.2 FAILED:', err);
  process.exit(1);
});

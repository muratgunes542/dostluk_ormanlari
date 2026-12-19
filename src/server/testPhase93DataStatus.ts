import fs from 'fs';
import os from 'os';
import path from 'path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dostluk-phase93-'));
const tempDb = path.join(tempDir, 'phase93.db');
process.env.TURSO_DATABASE_URL = `file:${tempDb}`;
process.env.NODE_ENV = 'test';

function mockResponse() {
  return {
    statusCode: 200,
    body: null as any,
    headers: {} as Record<string, string>,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
    setHeader(name: string, value: string) { this.headers[name] = value; return this; }
  };
}

async function main() {
  const [migrateMod, dbMod, authMod, questionsMod, mapPointsMod, reflectionsMod, rubricsMod, exportMod] =
    await Promise.all([
      import('./migrate'),
      import('../lib/db'),
      import('./auth'),
      import('../../server-routes/research/questions'),
      import('../../server-routes/research/map-points'),
      import('../../server-routes/research/reflections'),
      import('../../server-routes/research/rubrics'),
      import('../../server-routes/admin/export')
    ]);

  const { db } = dbMod;
  await migrateMod.runMigrations();

  // Rubric and reflection research statuses are added by the migration chain.

  await db.execute(`INSERT INTO schools (id,name,city,country,ecological_region,latitude,longitude,data_status)
    VALUES ('sch-real','Real School','Test','Türkiye','Test',39.9,32.8,'REAL')`);
  await db.execute(`INSERT INTO schools (id,name,city,country,ecological_region,latitude,longitude,data_status)
    VALUES ('sch-demo','Demo School','Test','Türkiye','Test',39.9,32.8,'DEMO')`);

  await db.execute(`INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status)
    VALUES ('grp-real','sch-real',NULL,'Real Group','5-6','REAL')`);
  await db.execute(`INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status)
    VALUES ('grp-demo','sch-demo',NULL,'Demo Group','5-6','DEMO')`);

  const users = [
    ['usr-real', 'Real User', 'real@test.local', 'STUDENT', 'sch-real', 'REAL', 'stu-real', 'grp-real'],
    ['usr-demo', 'Demo User', 'demo@test.local', 'STUDENT', 'sch-demo', 'DEMO', 'stu-demo', 'grp-demo'],
    ['usr-admin', 'Admin', 'admin93@test.local', 'ADMIN', 'sch-real', 'REAL', null, null],
    ['usr-demo-admin', 'Demo Admin', 'demoadmin93@test.local', 'ADMIN', 'sch-demo', 'DEMO', null, null]
  ];
  for (const [id, name, email, role, school, status] of users) {
    await db.execute({
      sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,data_status)
            VALUES (?,?,?,?,?,?,?)`,
      args: [id, name, email, authMod.hashPassword('Test123!'), role, school, status]
    });
  }
  for (const [userId, studentId, groupId] of [
    ['usr-real', 'stu-real', 'grp-real'],
    ['usr-demo', 'stu-demo', 'grp-demo']
  ]) {
    await db.execute({
      sql: `INSERT INTO students (id,user_id,group_id,display_name,grade_level,demo_flag,data_status)
            VALUES (?,?,?,?,?,?,?)`,
      args: [studentId, userId, groupId, 'Test Student', '5-6', 0,
        userId === 'usr-real' ? 'REAL' : 'DEMO']
    });
  }

  await db.execute(`INSERT INTO cores (id,code,name,description,central_question,icon_name)
    VALUES ('core-93','C93','Core','Test','Test?','leaf')`);
  await db.execute(`INSERT INTO learning_dimensions (id,code,name,description)
    VALUES ('dim-93','D93','Dimension','Test')`);
  await db.execute(`INSERT INTO activities (id,code,core_id,name,description,objective,level,duration_minutes,location,initial_curiosity,safety_notes,nature_ethics,backpack_items,day_number,data_status)
    VALUES ('act-93','A93','core-93','Activity','Test','Test','5-6',30,'Field','Why','Safe','Ethics','[]',1,'REAL')`);

  const tokens: Record<string, string> = {};
  for (const userId of ['usr-real', 'usr-demo', 'usr-admin', 'usr-demo-admin']) {
    tokens[userId] = await authMod.createSession(userId);
  }
  const call = async (handler: any, userId: string, method: string, body: any = {}, query: any = {}) => {
    const res = mockResponse();
    await handler({
      method,
      headers: { cookie: `dostluk_session=${tokens[userId]}` },
      body,
      query
    }, res);
    return res;
  };
  const pass = (name: string) => console.log(`PASS: ${name}`);
  const fail = (name: string, actual: any, expected: any) => {
    throw new Error(`${name}: expected ${expected}, got ${actual}`);
  };

  let res = await call(questionsMod.default, 'usr-real', 'POST', {
    studentId: 'stu-real', coreId: 'core-93', activityId: 'act-93',
    questionText: 'REAL question', data_status: 'DEMO'
  });
  if (res.statusCode !== 201) fail('REAL user creates record', res.statusCode, 201);
  const realQ = await db.execute(`SELECT data_status FROM questions WHERE question_text='REAL question'`);
  if (realQ.rows[0]?.data_status !== 'REAL') fail('REAL record status', realQ.rows[0]?.data_status, 'REAL');
  pass('REAL user record is REAL');

  res = await call(questionsMod.default, 'usr-demo', 'POST', {
    studentId: 'stu-demo', coreId: 'core-93', activityId: 'act-93',
    questionText: 'DEMO question', data_status: 'REAL'
  });
  if (res.statusCode !== 201) fail('DEMO user creates record', res.statusCode, 201);
  const demoQ = await db.execute(`SELECT data_status FROM questions WHERE question_text='DEMO question'`);
  if (demoQ.rows[0]?.data_status !== 'DEMO') fail('DEMO record status', demoQ.rows[0]?.data_status, 'DEMO');
  pass('DEMO user record remains DEMO despite REAL client payload');

  const nullStatus = authMod.getVerifiedDataStatus({ id: 'missing', role: 'STUDENT', data_status: null } as any);
  const invalidStatus = authMod.getVerifiedDataStatus({ id: 'invalid', role: 'STUDENT', data_status: 'UNKNOWN' } as any);
  if (nullStatus !== null) fail('Missing status rejection', nullStatus, null);
  pass('Missing data_status is rejected');
  if (invalidStatus !== null) fail('Invalid status rejection', invalidStatus, null);
  pass('Invalid data_status is rejected');

  await db.execute({
    sql: `INSERT INTO questions (id,student_id,activity_id,core_id,question_text,day_number,data_status)
          VALUES (?,?,?,?,?,?,?)`,
    args: ['q-synthetic', 'stu-demo', 'act-93', 'core-93', 'SYNTHETIC question', 1, 'SYNTHETIC']
  });
  await db.execute({
    sql: `INSERT INTO questions (id,student_id,activity_id,core_id,question_text,day_number,data_status)
          VALUES (?,?,?,?,?,?,?)`,
    args: ['q-test', 'stu-demo', 'act-93', 'core-93', 'TEST question', 1, 'TEST']
  });

  res = await call(exportMod.default, 'usr-admin', 'GET');
  if (res.statusCode !== 200) fail('Scientific export', res.statusCode, 200);
  const csv = res.body.csv as string;
  if (!csv.includes('REAL question')) fail('REAL appears in CSV', 'missing', 'present');
  if (csv.includes('DEMO question') || csv.includes('SYNTHETIC question') || csv.includes('TEST question')) {
    fail('Non-REAL appears in CSV', 'present', 'excluded');
  }
  pass('CSV includes REAL and excludes DEMO, SYNTHETIC, TEST');

  await db.execute({
    sql: `INSERT INTO questions (id,student_id,activity_id,core_id,question_text,day_number,data_status)
          VALUES (?,?,?,?,?,?,?)`,
    args: ['q-real-direct', 'stu-real', 'act-93', 'core-93', 'Before fake update', 1, 'REAL']
  });
  res = await call(questionsMod.default, 'usr-real', 'POST', {
    id: 'q-real-direct',
    studentId: 'stu-real',
    coreId: 'core-93',
    activityId: 'act-93',
    questionText: 'After fake update',
    data_status: 'DEMO'
  });
  const realAfter = await db.execute(`SELECT data_status FROM questions WHERE id='q-real-direct'`);
  if (realAfter.rows[0]?.data_status !== 'REAL') fail('Existing REAL cannot be changed', realAfter.rows[0]?.data_status, 'REAL');
  pass('Client fake data_status cannot change existing REAL');

  res = await call(reflectionsMod.default, 'usr-demo', 'POST', {
    studentId: 'stu-demo', activityId: 'act-93', learned: 'Demo learned', uncertain: 'Demo uncertain'
  });
  if (res.statusCode !== 201) fail('Reflection create', res.statusCode, 201);
  res = await call(rubricsMod.default, 'usr-admin', 'POST', {
    studentId: 'stu-real', activityId: 'act-93', dimensionId: 'dim-93', score: 4
  });
  if (res.statusCode !== 201) fail('Rubric create', res.statusCode, 201);
  const refRow = await db.execute(`SELECT data_status FROM reflections WHERE learned='Demo learned'`);
  const rubRow = await db.execute(`SELECT data_status FROM rubric_scores WHERE student_id='stu-real'`);
  if (refRow.rows[0]?.data_status !== 'DEMO') fail('Reflection status', refRow.rows[0]?.data_status, 'DEMO');
  if (rubRow.rows[0]?.data_status !== 'REAL') fail('Rubric status', rubRow.rows[0]?.data_status, 'REAL');
  pass('Reflection and rubric statuses are preserved');

  res = await call(mapPointsMod.default, 'usr-demo-admin', 'POST', {
    schoolId: 'sch-demo', coreId: 'core-93', title: 'Demo Map',
    layerType: 'TREE', latitude: 39.9, longitude: 32.8, data_status: 'REAL'
  });
  if (res.statusCode !== 201) fail('Demo map point create', res.statusCode, 201);
  const mpRow = await db.execute(`SELECT data_status FROM map_points WHERE title='Demo Map'`);
  if (mpRow.rows[0]?.data_status !== 'DEMO') fail('Map point status', mpRow.rows[0]?.data_status, 'DEMO');
  pass('Map point uses server DEMO status and no REAL default');

  db.close();
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  console.log('--- TEST 9.3 DATA STATUS SECURITY TESTS PASSED ---');
}

main().catch(err => {
  console.error('TEST 9.3 FAILED:', err);
  process.exit(1);
});

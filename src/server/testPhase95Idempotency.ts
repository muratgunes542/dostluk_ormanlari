import fs from 'fs';
import os from 'os';
import path from 'path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dostluk-phase95-'));
const tempDb = path.join(tempDir, 'phase95.db');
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
  const [dbMod, authMod, observationsMod] = await Promise.all([
    import('../lib/db'),
    import('./auth'),
    import('../../server-routes/research/observations')
  ]);
  const { db } = dbMod;

  await db.batch([
    { sql: `CREATE TABLE users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL, school_id TEXT,
      grade_level TEXT, data_status TEXT NOT NULL, is_active INTEGER NOT NULL DEFAULT 1
    )`, args: [] },
    { sql: `CREATE TABLE sessions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL
    )`, args: [] },
    { sql: `CREATE TABLE project_groups (
      id TEXT PRIMARY KEY, school_id TEXT, teacher_id TEXT, name TEXT,
      grade_level TEXT, data_status TEXT
    )`, args: [] },
    { sql: `CREATE TABLE students (
      id TEXT PRIMARY KEY, user_id TEXT, group_id TEXT, display_name TEXT,
      grade_level TEXT, demo_flag INTEGER, data_status TEXT
    )`, args: [] },
    { sql: `CREATE TABLE observations (
      id TEXT PRIMARY KEY, student_id TEXT, activity_id TEXT, core_id TEXT,
      observation_text TEXT, latitude REAL, longitude REAL, data_status TEXT
    )`, args: [] },
    { sql: `CREATE TABLE idempotency_requests (
      idempotency_key TEXT NOT NULL,
      user_id TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      request_hash TEXT NOT NULL,
      status TEXT NOT NULL,
      status_code INTEGER,
      response_body TEXT,
      created_at TEXT,
      PRIMARY KEY (idempotency_key, user_id, endpoint)
    )`, args: [] }
  ], 'write');

  await db.execute({
    sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,grade_level,data_status)
          VALUES (?,?,?,?,?,?,?,?)`,
    args: ['usr-a', 'Student A', 'a95@test.local', authMod.hashPassword('Test123!'),
      'STUDENT', 'sch-a', '5-6', 'REAL']
  });
  await db.execute({
    sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,grade_level,data_status)
          VALUES (?,?,?,?,?,?,?,?)`,
    args: ['usr-b', 'Student B', 'b95@test.local', authMod.hashPassword('Test123!'),
      'STUDENT', 'sch-b', '5-6', 'REAL']
  });
  await db.execute({
    sql: `INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status)
          VALUES (?,?,?,?,?,?)`,
    args: ['grp-a', 'sch-a', null, 'A', '5-6', 'REAL']
  });
  await db.execute({
    sql: `INSERT INTO project_groups (id,school_id,teacher_id,name,grade_level,data_status)
          VALUES (?,?,?,?,?,?)`,
    args: ['grp-b', 'sch-b', null, 'B', '5-6', 'REAL']
  });
  await db.execute({
    sql: `INSERT INTO students (id,user_id,group_id,display_name,grade_level,demo_flag,data_status)
          VALUES (?,?,?,?,?,?,?)`,
    args: ['stu-a', 'usr-a', 'grp-a', 'A', '5-6', 0, 'REAL']
  });
  await db.execute({
    sql: `INSERT INTO students (id,user_id,group_id,display_name,grade_level,demo_flag,data_status)
          VALUES (?,?,?,?,?,?,?)`,
    args: ['stu-b', 'usr-b', 'grp-b', 'B', '5-6', 0, 'REAL']
  });

  const tokenA = await authMod.createSession('usr-a');
  const tokenB = await authMod.createSession('usr-b');

  async function call(userToken: string, body: any, key: string) {
    const res = mockResponse();
    await observationsMod.default({
      method: 'POST',
      headers: {
        cookie: `dostluk_session=${userToken}`,
        'Idempotency-Key': key
      },
      body
    }, res);
    return res;
  }

  const pass = (name: string) => console.log(`PASS: ${name}`);
  const assert = (name: string, actual: any, expected: any) => {
    if (actual !== expected) throw new Error(`${name}: expected ${expected}, got ${actual}`);
  };

  const body = { observationText: 'Tree bark observed', activityId: 'act-1', coreId: 'core-1' };
  let res1 = await call(tokenA, body, 'same-request-key');
  let res2 = await call(tokenA, body, 'same-request-key');
  assert('Repeated key status', res1.statusCode, 201);
  assert('Repeated key replay status', res2.statusCode, 201);
  assert('Repeated key same result', res2.body.id, res1.body.id);
  const repeatCount = await db.execute(`SELECT COUNT(*) AS count FROM observations`);
  assert('Repeated key creates one record', repeatCount.rows[0].count, 1);
  pass('Same key and same request replay one record');

  const changed = await call(tokenA,
    { observationText: 'Changed content', activityId: 'act-1', coreId: 'core-1' },
    'same-request-key');
  assert('Changed content with used key', changed.statusCode, 409);
  pass('Changed content is rejected for an existing key');

  const diffKey = await call(tokenA,
    { observationText: 'A second distinct observation', activityId: 'act-1', coreId: 'core-1' },
    'different-request-key');
  assert('Different key creates observation', diffKey.statusCode, 201);
  const countAfterDifferent = await db.execute(`SELECT COUNT(*) AS count FROM observations`);
  assert('Different key creates second record', countAfterDifferent.rows[0].count, 2);
  pass('Different keys allow distinct observations');

  const concurrentBody = { observationText: 'Concurrent observation', activityId: 'act-1', coreId: 'core-1' };
  const concurrent = await Promise.all([
    call(tokenA, concurrentBody, 'concurrent-key'),
    call(tokenA, concurrentBody, 'concurrent-key')
  ]);
  assert('Concurrent first status', concurrent[0].statusCode, 201);
  assert('Concurrent replay status', concurrent[1].statusCode, 201);
  assert('Concurrent same resource', concurrent[1].body.id, concurrent[0].body.id);
  const concurrentCount = await db.execute({
    sql: `SELECT COUNT(*) AS count FROM observations WHERE observation_text = ?`,
    args: ['Concurrent observation']
  });
  assert('Concurrent duplicate count', concurrentCount.rows[0].count, 1);
  pass('Concurrent retry creates one record');

  const userBKey = await call(tokenB,
    { observationText: 'Student B observation', activityId: 'act-1', coreId: 'core-1' },
    'same-request-key');
  assert('Different user can reuse key name', userBKey.statusCode, 201);
  pass('Different user key scope is independent');

  await db.execute({
    sql: `INSERT INTO observations (id,student_id,activity_id,core_id,observation_text,data_status)
          VALUES (?,?,?,?,?,?)`,
    args: ['obs-a-owned', 'stu-a', 'act-1', 'core-1', 'Original A', 'REAL']
  });
  const unauthorizedResult = await call(tokenB,
    { id: 'obs-a-owned', studentId: 'stu-a', observationText: 'Unauthorized overwrite',
      activityId: 'act-1', coreId: 'core-1' },
    'unauthorized-key');
  assert('Unknown or unauthorized same-id body', unauthorizedResult.statusCode, 403);
  pass('Unauthorized same-id overwrite is denied');

  const overwriteA = await call(tokenA,
    { id: 'obs-a-owned', studentId: 'stu-a', observationText: 'Updated A',
      activityId: 'act-1', coreId: 'core-1' },
    'update-owned-key');
  assert('Owned same-id update', overwriteA.statusCode, 201);
  const overwriteB = await call(tokenB,
    { id: 'obs-a-owned', studentId: 'stu-b', observationText: 'Hijack',
      activityId: 'act-1', coreId: 'core-1' },
    'hijack-key');
  assert('Other student cannot overwrite record', overwriteB.statusCode, 403);
  pass('Same id cannot overwrite another student record');

  const failedKey = 'failed-operation-key';
  const failed = await call(tokenB,
    { id: 'obs-a-owned', studentId: 'stu-a', observationText: 'Unauthorized failed operation' },
    failedKey);
  assert('Failed operation status', failed.statusCode, 403);
  const retryValid = await call(tokenB,
    { studentId: 'stu-b', activityId: 'act-1', coreId: 'core-1', observationText: 'Retry after failure' },
    failedKey);
  assert('Failed operation key remains reusable', retryValid.statusCode, 201);
  pass('Failed operations are not stored as successful responses');

  db.close();
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  console.log('--- TEST 9.5 IDEMPOTENCY SECURITY TESTS PASSED ---');
}

main().catch(err => {
  console.error('TEST 9.5 FAILED:', err);
  process.exit(1);
});

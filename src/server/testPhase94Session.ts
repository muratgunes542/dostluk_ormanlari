import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dostluk-phase94-'));
const tempDb = path.join(tempDir, 'phase94.db');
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
  const [dbMod, authMod, exportMod, logoutMod, sessionMod] = await Promise.all([
    import('../lib/db'),
    import('./auth'),
    import('../../server-routes/admin/export'),
    import('../../server-routes/auth/logout'),
    import('../../server-routes/auth/session')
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
    { sql: `CREATE TABLE questions (id TEXT PRIMARY KEY, student_id TEXT, activity_id TEXT, core_id TEXT, question_text TEXT, day_number INTEGER, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE observations (id TEXT PRIMARY KEY, student_id TEXT, activity_id TEXT, core_id TEXT, observation_text TEXT, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE measurements (id TEXT PRIMARY KEY, observation_id TEXT, variable_name TEXT, value REAL, unit TEXT, method TEXT, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE reflections (id TEXT PRIMARY KEY, student_id TEXT, activity_id TEXT, learned TEXT, uncertain TEXT, new_question TEXT, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE instructor_observations (id TEXT PRIMARY KEY, student_id TEXT, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE rubric_scores (id TEXT PRIMARY KEY, student_id TEXT, dimension_id TEXT, score INTEGER, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE map_points (id TEXT PRIMARY KEY, data_status TEXT)`, args: [] },
    { sql: `CREATE TABLE schools (id TEXT PRIMARY KEY, name TEXT)`, args: [] }
  ], 'write');

  await db.execute({
    sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,grade_level,data_status)
          VALUES (?,?,?,?,?,?,?,?)`,
    args: ['usr-admin', 'Admin', 'admin94@test.local', authMod.hashPassword('Test123!'),
      'ADMIN', 'sch-1', null, 'REAL']
  });
  await db.execute({
    sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,grade_level,data_status)
          VALUES (?,?,?,?,?,?,?,?)`,
    args: ['usr-student', 'Student', 'student94@test.local', authMod.hashPassword('Test123!'),
      'STUDENT', 'sch-1', '5-6', 'REAL']
  });

  const pass = (name: string) => console.log(`PASS: ${name}`);
  const assertStatus = (name: string, actual: number, expected: number) => {
    if (actual !== expected) throw new Error(`${name}: expected ${expected}, got ${actual}`);
  };
  const iso = (timestamp: number) => new Date(timestamp).toISOString();

  const validToken = await authMod.createSession('usr-admin');
  let user = await authMod.getSessionUser(validToken);
  if (!user || user.id !== 'usr-admin') throw new Error('Valid session was rejected');
  pass('Valid session accepted');

  const expiredToken = 'expired-token';
  await db.execute({
    sql: `INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)`,
    args: ['s-expired', 'usr-admin', crypto.createHash('sha256').update(expiredToken).digest('hex'),
      iso(Date.now() - 60_000)]
  });
  user = await authMod.getSessionUser(expiredToken);
  if (user !== null) throw new Error('Expired session was accepted');
  pass('Expired session rejected');

  const sameDayToken = 'same-day-expired';
  const sameDayExpiry = new Date();
  sameDayExpiry.setHours(0, 1, 0, 0);
  await db.execute({
    sql: `INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)`,
    args: ['s-same-day', 'usr-admin', crypto.createHash('sha256').update(sameDayToken).digest('hex'),
      iso(sameDayExpiry.getTime())]
  });
  if (await authMod.getSessionUser(sameDayToken) !== null) throw new Error('Same-day expired session was accepted');
  pass('Same-day expired session rejected');

  const previousDayToken = 'previous-day-expired';
  await db.execute({
    sql: `INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)`,
    args: ['s-prev-day', 'usr-admin', crypto.createHash('sha256').update(previousDayToken).digest('hex'),
      iso(Date.now() - 25 * 60 * 60 * 1000)]
  });
  if (await authMod.getSessionUser(previousDayToken) !== null) throw new Error('Previous-day expired session was accepted');
  pass('Previous-day expired session rejected');

  const futureToken = 'future-token';
  await db.execute({
    sql: `INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)`,
    args: ['s-future', 'usr-admin', crypto.createHash('sha256').update(futureToken).digest('hex'),
      iso(Date.now() + 60 * 60 * 1000)]
  });
  const futureUser = await authMod.getSessionUser(futureToken);
  if (futureUser?.id !== 'usr-admin') throw new Error('Future-expiry session was rejected');
  pass('Future-expiry session accepted');

  const logoutToken = await authMod.createSession('usr-admin');
  const logoutRes = mockResponse();
  await logoutMod.default({
    method: 'POST',
    headers: { cookie: `dostluk_session=${logoutToken}` }
  }, logoutRes);
  if (logoutRes.statusCode !== 200) throw new Error('Logout failed');
  if (await authMod.getSessionUser(logoutToken) !== null) throw new Error('Logout left session valid');
  const setCookie = logoutRes.headers['Set-Cookie'];
  if (!setCookie?.includes('Max-Age=0') || !setCookie.includes('Path=/') || !setCookie.includes('SameSite=strict')) {
    throw new Error(`Invalid logout cookie: ${setCookie}`);
  }
  pass('Logout destroys session and clears cookie correctly');

  const deletedToken = await authMod.createSession('usr-admin');
  await authMod.destroySession(deletedToken);
  if (await authMod.getSessionUser(deletedToken) !== null) throw new Error('Deleted session token remained valid');
  pass('Deleted session token rejected');

  const unauthExport = mockResponse();
  await exportMod.default({ method: 'GET', headers: {} }, unauthExport);
  assertStatus('Unauthenticated export', unauthExport.statusCode, 401);
  pass('Unauthenticated export returns 401');

  const studentToken = await authMod.createSession('usr-student');
  const forbiddenExport = mockResponse();
  await exportMod.default({
    method: 'GET',
    headers: { cookie: `dostluk_session=${studentToken}` }
  }, forbiddenExport);
  assertStatus('Unauthorized export', forbiddenExport.statusCode, 403);
  pass('Other-role session export returns 403');

  const studentSessionRes = mockResponse();
  await sessionMod.default({
    method: 'GET',
    headers: { cookie: `dostluk_session=${studentToken}` }
  }, studentSessionRes);
  if (studentSessionRes.statusCode !== 200 || studentSessionRes.body?.user?.id !== 'usr-student') {
    throw new Error('Session for another user was incorrectly accepted or rejected');
  }
  pass('A user session cannot be treated as another user');

  db.close();
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  console.log('--- TEST 9.4 SESSION SECURITY TESTS PASSED ---');
}

main().catch(err => {
  console.error('TEST 9.4 FAILED:', err);
  process.exit(1);
});

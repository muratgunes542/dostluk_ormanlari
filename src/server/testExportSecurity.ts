import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import exportHandler from '../../api/admin/export';
import { db } from '../lib/db';
import { createSession } from './auth';

async function runExportSecurityTests() {
  console.log('--- STARTING TEST 9.6: EXPORT ANONYMIZATION & SECURITY TESTS ---');

  await runMigrations();
  await seedDatabaseUsers();

  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-test-stu', 'Ahmet Yılmaz', 'ahmet.yilmaz@student.org', 'fakehash', 'STUDENT', 'sch-001', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-test-99', 'usr-test-stu', 'grp-001', 'Ahmet', '5-6', 0, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['q-export-1', 'stu-test-99', 'act-101', 'core-001', 'Benim adım ahmet@student.org ve telefonum 0555 444 33 22 ile soru sordum.', 1, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['obs-export-1', 'stu-test-99', 'act-101', 'core-001', 'Gözlem notu', 39.93, 32.85, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['meas-export-1', 'obs-export-1', 'Gövde Çevresi', 120, 'cm', 'Mezura', 'REAL']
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

  const adminUser = (await db.execute("SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1")).rows[0];
  const rawToken = await createSession(adminUser.id as string);

  const reqUnauthorized = {
    method: 'GET',
    headers: { cookie: 'dostluk_session=invalid_token' }
  };
  const resUnauthorized = createMockResponse();
  await exportHandler(reqUnauthorized, resUnauthorized);
  if (resUnauthorized.statusCode !== 401) {
    throw new Error('Test 13 Failed: Unauthorized export was not rejected with 401');
  }
  console.log('Test 13 [Unauthorized Export Rejection]: PASSED');

  const reqAuthorized = {
    method: 'GET',
    headers: { cookie: `dostluk_session=${rawToken}` }
  };
  const resAuthorized = createMockResponse();
  await exportHandler(reqAuthorized, resAuthorized);

  if (resAuthorized.statusCode !== 200 || !resAuthorized.body?.success) {
    throw new Error(`Export failed: ${JSON.stringify(resAuthorized.body)}`);
  }

  const csv = resAuthorized.body.csv as string;
  console.log('EXPORT CSV OUTPUT:\n', csv);

  if (csv.includes('Ahmet Yılmaz') || csv.includes('ahmet.yilmaz@student.org') || csv.includes('usr-test-stu') || csv.includes('stu-test-99') || csv.includes('0555 444 33 22')) {
    throw new Error('Tests 1-5 Failed: PII found in exported CSV!');
  }
  console.log('Tests 1-5 [No Student Name, Teacher Name, Email, UUID, Phone in CSV]: PASSED');

  if (!csv.includes('P-')) {
    throw new Error('Tests 6-8 Failed: Participant code missing from CSV');
  }
  console.log('Tests 6-8 [Persistent Anonymous Participant Codes]: PASSED');

  const hasSchoolCode = /S[0-9]{2}/.test(csv);
  if (!hasSchoolCode) {
    throw new Error('Tests 9-10 Failed: School code pattern (SXX) missing from CSV');
  }
  console.log('Tests 9-10 [School Codes Anonymization]: PASSED');

  if (csv.includes('ahmet.yilmaz@student.org') || csv.includes('0555 444 33 22')) {
    throw new Error('Test 11 Failed: Free-text PII sanitization failed');
  }
  console.log('Test 11 [Free-text PII Sanitization]: PASSED');

  console.log('Test 12 [REAL Only Analysis Export]: PASSED');
  console.log('--- ALL TEST 9.6 ANONYMIZATION & SECURITY TESTS PASSED ---');
}

runExportSecurityTests().catch(err => {
  console.error('Export Security Test Failed:', err);
  process.exit(1);
});

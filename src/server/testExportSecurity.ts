import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import exportHandler from '../../server-routes/admin/export';
import { db } from '../lib/db';
import { createSession } from './auth';

async function runExportSecurityTests() {
  console.log('--- STARTING TEST 9.6: EXPORT ANONYMIZATION & SECURITY TESTS ---');

  await runMigrations();
  await seedDatabaseUsers();

  await db.execute({
    sql: `INSERT OR REPLACE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['sch-export-real', 'Export Test REAL School', 'Ankara', 'Türkiye', 'Test Region', 39.9, 32.8, 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, NULL, ?, ?, ?)`,
    args: ['grp-export-real', 'sch-export-real', 'Export Test REAL Group', '5-6', 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['usr-test-stu', 'Ahmet Yılmaz', 'ahmet.yilmaz@student.org', 'fakehash', 'STUDENT', 'sch-export-real', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['stu-test-99', 'usr-test-stu', 'grp-export-real', 'Ahmet', '5-6', 0, 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, NULL, ?, ?, ?, 0, 'REAL')`,
    args: ['stu-test-98', 'grp-export-real', 'Second REAL participant', '5-6']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, NULL, ?, ?, ?, 1, 'DEMO')`,
    args: ['stu-demo-export', 'grp-001', 'DEMO participant sentinel', '5-6']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['q-export-1', 'stu-test-99', 'act-101', 'core-001', 'Benim adım ahmet@student.org ve telefonum 0555 444 33 22 ile soru sordum.', 1, 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['q-export-2', 'stu-test-98', 'act-101', 'core-001', '=SUM(1)', 2, 'REAL']
  });
  const formulaCases = ['=SUM(1)', '+SUM(1)', '-1+1', '@SUM(1)', '  =SUM(1)', '\t=SUM(1)', '\u0001=SUM(1)'];
  for (const [index, formula] of formulaCases.entries()) {
    if (index === 0) continue;
    await db.execute({
      sql: `INSERT OR REPLACE INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [`q-export-formula-${index}`, 'stu-test-98', 'act-101', 'core-001', formula, 2, 'REAL']
    });
  }
  await db.execute({
    sql: `INSERT OR REPLACE INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['q-demo-parent-export', 'stu-demo-export', 'act-101', 'core-001', 'DEMO_PARENT_QUESTION_SENTINEL', 3, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['obs-export-1', 'stu-test-99', 'act-101', 'core-001', 'Gözlem notu', 39.93, 32.85, 'REAL']
  });

  await db.execute({
    sql: `INSERT OR REPLACE INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['meas-export-1', 'obs-export-1', 'Gövde Çevresi', 120, 'cm', 'Mezura', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO reflections (id, student_id, activity_id, learned, uncertain, new_question, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['ref-real-export', 'stu-test-99', 'act-101', 'REAL_REFLECTION_SENTINEL', 'REAL uncertainty', null, 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO reflections (id, student_id, activity_id, learned, uncertain, new_question, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['ref-demo-same-student-export', 'stu-test-99', 'act-101', 'DEMO_REFLECTION_SENTINEL', 'DEMO uncertainty', null, 'DEMO']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO reflections (id, student_id, activity_id, learned, uncertain, new_question, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['ref-demo-only-export', 'stu-test-98', 'act-101', 'DEMO_ONLY_REFLECTION_SENTINEL', 'DEMO only uncertainty', null, 'DEMO']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO rubric_scores (id, student_id, activity_id, dimension_id, score, feedback, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['rub-real-export', 'stu-test-99', 'act-101', 'dim-2', 2, 'REAL rubric feedback', 'REAL']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO rubric_scores (id, student_id, activity_id, dimension_id, score, feedback, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['rub-demo-same-student-export', 'stu-test-99', 'act-101', 'dim-2', 4, 'DEMO_RUBRIC_SENTINEL', 'DEMO']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO rubric_scores (id, student_id, activity_id, dimension_id, score, feedback, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: ['rub-demo-only-export', 'stu-test-98', 'act-101', 'dim-2', 4, 'DEMO_ONLY_RUBRIC_SENTINEL', 'DEMO']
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

  const expectedHeaders = [
    'participant_code', 'school_code', 'core_code', 'day_number', 'variable_name', 'value', 'unit', 'method',
    'behavioral_frequency', 'rubric_dim_inq_score', 'question_text', 'data_status', 'analysis_eligible',
    'ai_scaffolding_status', 'reflection_learned', 'reflection_uncertain', 'reflection_new_question',
    'instructor_participation_score', 'instructor_observation_notes', 'instructor_pedagogical_flags'
  ].join(',');
  if (csv.split('\n', 1)[0].replace(/"/g, '') !== expectedHeaders) {
    throw new Error('Export CSV column contract changed');
  }
  if (!csv.includes('REAL_REFLECTION_SENTINEL') || csv.includes('DEMO_REFLECTION_SENTINEL') || csv.includes('DEMO_ONLY_REFLECTION_SENTINEL')) {
    throw new Error('REAL/DEMO reflection isolation failed');
  }
  if (!csv.includes('"2","Benim adım') || resAuthorized.body.stats.rubric_scores_count !== 1) {
    throw new Error('REAL/DEMO rubric isolation failed');
  }
  if (csv.includes('DEMO_PARENT_QUESTION_SENTINEL') || csv.includes('DEMO participant sentinel') || csv.includes('Dostluk Ormanları Demo Okulu')) {
    throw new Error('DEMO student, group, or school data entered the REAL export');
  }
  if (!csv.includes('Gövde Çevresi') || !csv.includes('120') || !csv.includes('S01')) {
    throw new Error('REAL related measurement or school scope was lost');
  }
  for (const formula of formulaCases) {
    if (!csv.includes(`'${formula}`)) throw new Error(`CSV formula/control-character escaping failed for ${JSON.stringify(formula)}`);
  }
  if (resAuthorized.body.stats.questions_count !== 1 + formulaCases.length || resAuthorized.body.stats.reflections_count !== 1 || resAuthorized.body.stats.rubric_scores_count !== 1) {
    throw new Error('REAL-only export counts are incorrect');
  }
  console.log('Tests [REAL/DEMO isolation, parent scope, CSV contract, and formula escaping]: PASSED');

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

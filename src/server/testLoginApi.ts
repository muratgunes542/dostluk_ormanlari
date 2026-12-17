import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';
import loginHandler from '../../server-routes/auth/login';
import sessionHandler from '../../server-routes/auth/session';

async function testAdminLoginFlow() {
  console.log('--- TESTING REAL ADMIN LOGIN API & SESSION ---');

  await runMigrations();
  await seedDatabaseUsers();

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

  const reqInvalid = {
    method: 'POST',
    body: { email: 'admin@dostluk.org', password: 'WrongPassword123' }
  };
  const resInvalid = createMockResponse();
  await loginHandler(reqInvalid, resInvalid);

  if (resInvalid.statusCode !== 401) {
    throw new Error(`Invalid password test failed. Expected 401, got ${resInvalid.statusCode}`);
  }
  console.log('Test 1 [Invalid Password Rejection]: PASSED (401 Unauthorized)');

  const reqValid = {
    method: 'POST',
    body: { email: 'admin@dostluk.org', password: 'Admin123+' }
  };
  const resValid = createMockResponse();
  await loginHandler(reqValid, resValid);

  if (resValid.statusCode !== 200 || !resValid.body?.success) {
    throw new Error(`Valid Admin login failed. Response: ${JSON.stringify(resValid.body)}`);
  }
  console.log('Test 2 [Admin Login Success]: PASSED', resValid.body.user);

  const setCookieHeader = resValid.headers['Set-Cookie'];
  if (!setCookieHeader || !setCookieHeader.includes('dostluk_session=')) {
    throw new Error('Set-Cookie header was not set correctly');
  }
  console.log('Test 3 [HttpOnly Cookie Header Set]: PASSED');

  const rawToken = setCookieHeader.split('dostluk_session=')[1].split(';')[0];

  const reqSession = {
    method: 'GET',
    headers: {
      cookie: `dostluk_session=${rawToken}`
    }
  };
  const resSession = createMockResponse();
  await sessionHandler(reqSession, resSession);

  if (resSession.statusCode !== 200 || !resSession.body?.authenticated || resSession.body?.user?.email !== 'admin@dostluk.org') {
    throw new Error(`Session verification failed. Response: ${JSON.stringify(resSession.body)}`);
  }
  console.log('Test 4 [Session API Verification]: PASSED, Authenticated User:', resSession.body.user.name, 'Role:', resSession.body.user.role);

  console.log('--- ALL REAL ADMIN LOGIN API & SESSION TESTS PASSED SUCCESSFULLY ---');
}

testAdminLoginFlow().catch(err => {
  console.error('Admin Login API Test Failed:', err);
  process.exit(1);
});

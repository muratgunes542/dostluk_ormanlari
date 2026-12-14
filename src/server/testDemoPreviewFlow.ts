import path from 'path';
process.env.TURSO_DATABASE_URL='file:demo-preview.db';
process.env.DEMO_SEED_TARGET='file:demo-preview.db';
process.env.ENABLE_DEMO_DATA='true';
process.env.NODE_ENV='development';

async function main(){
 if(process.env.TURSO_DATABASE_URL!=='file:demo-preview.db')throw new Error('Unsafe target');
 const [{db},{hashPassword},{createServer}]=await Promise.all([import('../lib/db'),import('./auth'),import('vite')]);
 await db.execute({sql:'UPDATE users SET password_hash=? WHERE id=?',args:[hashPassword('PreviewOnly#2026!'),'usr-admin-001']});
 const app=await createServer({configFile:path.resolve('vite.config.ts'),server:{host:'127.0.0.1',port:5186,strictPort:true}});
 try{
  await app.listen();
  const addr=app.httpServer?.address();if(!addr||typeof addr==='string')throw new Error('Test server did not bind');const base=`http://127.0.0.1:${addr.port}`;
  const login=await fetch(`${base}/api/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@dostluk.org',password:'PreviewOnly#2026!'})});if(login.status!==200)throw new Error(`login HTTP ${login.status}: ${await login.text()}`);const cookie=login.headers.get('set-cookie')?.split(';')[0];if(!cookie)throw new Error('Login did not set a session cookie');
  const get=async(endpoint:string)=>{const response=await fetch(`${base}${endpoint}`,{headers:{cookie}});const body=await response.json();if(!response.ok)throw new Error(`${endpoint} HTTP ${response.status}: ${body.error||'API failure'}`);return body};
  const post=async(endpoint:string,body:unknown)=>{const response=await fetch(`${base}${endpoint}`,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});const payload=await response.json();return {status:response.status,body:payload}};
  await get('/api/admin/schools');await get('/api/admin/users');await get('/api/activities/plans');
  const preview=await get('/api/admin/demo-data');if(preview.counts.students!==12)throw new Error('Expected 12 DEMO students in preview');
  for(let i=0;i<2;i++){const seeded=await post('/api/admin/demo-seed',{});if(seeded.status!==200)throw new Error(`Seed HTTP ${seeded.status}: ${seeded.body.error}`)}const repeated=await get('/api/admin/demo-data');if(repeated.counts.students!==12)throw new Error('DEMO seed was not idempotent');
  if((await post('/api/admin/demo-data',{action:'hide'})).status!==200)throw new Error('Hide failed');const hidden=await get('/api/activities/catalog');if(hidden.activities.length)throw new Error('DEMO catalog leaked while hidden');if((await post('/api/admin/demo-data',{action:'show'})).status!==200)throw new Error('Show failed');
  const previewAgain=await get('/api/admin/demo-data');const denied=await post('/api/admin/demo-data',{action:'purge',confirmationToken:previewAgain.confirmationToken});if(denied.status!==400)throw new Error('Purge without dual confirmation was accepted');
  const approved=await get('/api/admin/demo-data');const purged=await post('/api/admin/demo-data',{action:'purge',confirmationToken:approved.confirmationToken,confirmationText:approved.confirmationText,confirmAgain:true});if(purged.status!==200||!purged.body.realRecordsUnchanged)throw new Error(`Confirmed purge failed: ${JSON.stringify(purged.body)}`);
  for(const endpoint of ['/api/admin/schools','/api/admin/users','/api/activities/plans','/api/admin/demo-data','/api/admin/demo-audit'])await get(endpoint);const after=await get('/api/admin/demo-data');if(after.counts.students!==0)throw new Error('DEMO students remain after purge');const health=await get('/api/health');if(health.databaseLabel!=='demo-preview.db')throw new Error('Unexpected database label');
  console.log('PASS real Vite HTTP flow: ADMIN login; dashboard APIs; preview counts; idempotent seed; hide/show; unconfirmed purge denied; confirmed purge; REAL fingerprint; admin intact; post-purge management APIs; safe DB label');
 }finally{await app.close();await db.close();}
}
main().catch(error=>{console.error('DEMO preview flow failed:',error);process.exitCode=1});

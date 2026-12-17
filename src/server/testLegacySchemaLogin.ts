import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const testDir=fs.mkdtempSync(path.join(process.env.TEMP||process.cwd(),'dostluk-legacy-login-'));
process.env.TURSO_DATABASE_URL=pathToFileURL(path.join(testDir,'legacy.db')).href;
process.env.NODE_ENV='test';

async function main(){
 const [{db},{hashPassword,getSessionUser},{default:loginApi}]=await Promise.all([import('../lib/db'),import('./auth'),import('../../server-routes/auth/login')]);
 try{
  await db.execute(`CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE,password_hash TEXT,role TEXT,school_id TEXT,grade_level TEXT,data_status TEXT,created_at TEXT,updated_at TEXT)`);
  await db.execute(`CREATE TABLE sessions(id TEXT PRIMARY KEY,user_id TEXT,token_hash TEXT UNIQUE,expires_at TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
  await db.execute({sql:`INSERT INTO users(id,name,email,password_hash,role,school_id,grade_level,data_status) VALUES(?,?,?,?,?,?,?,?)`,args:['legacy-admin','Legacy Admin','legacy@example.test',hashPassword('LegacyPassword123!'),'ADMIN','sch-legacy',null,'DEMO']});
  const res:any={statusCode:200,headers:{},body:null,status(n:number){this.statusCode=n;return this;},json(data:any){this.body=data;return this;},setHeader(name:string,value:string){this.headers[name]=value;}};
  await loginApi({method:'POST',headers:{},body:{email:'legacy@example.test',password:'LegacyPassword123!'}},res);
  if(res.statusCode!==200)throw new Error(`Legacy login failed before migration: HTTP ${res.statusCode}`);
  const token=String(res.headers['Set-Cookie']).split('dostluk_session=')[1].split(';')[0];
  const user=await getSessionUser(token);
  if(user?.id!=='legacy-admin')throw new Error('Legacy session could not be read without users.is_active');
  console.log('PASS login and session work on 001-era schema without modifying local.db or applying 003.');
 }finally{await db.close();try{fs.rmSync(testDir,{recursive:true,force:true});}catch{/* The suite removes its isolated TEMP directory after each run. */}}
}
main().catch(error=>{console.error('Legacy schema login test failed:',error);process.exitCode=1;});

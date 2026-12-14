import { db } from '../lib/db';

export async function isDemoVisible():Promise<boolean>{
  try{const result=await db.execute('SELECT is_visible FROM demo_environment_settings WHERE id=1');return Number(result.rows[0]?.is_visible??1)===1;}
  catch(error:any){if(/no such table: demo_environment_settings/i.test(String(error?.message)))throw new Error('Bu veritabanında 004_demo_environment migration’ı eksik.');throw error;}
}

export async function demoVisibilityClause(alias:string):Promise<string>{
  return await isDemoVisible()?"1=1":`${alias}.data_status <> 'DEMO'`;
}

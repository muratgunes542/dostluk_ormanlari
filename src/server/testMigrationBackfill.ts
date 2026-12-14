import fs from 'fs';
import os from 'os';
import path from 'path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dostluk-migrations-'));
process.env.TURSO_DATABASE_URL=`file:${path.join(dir,'legacy.db')}`;
process.env.NODE_ENV='test';

async function main(){
 const {db}=await import('../lib/db');const {runMigrations}=await import('./migrate');
 const initial=fs.readFileSync(path.resolve(process.cwd(),'migrations/001_initial_schema.sql'),'utf8').split('\n').filter(line=>!line.trim().startsWith('--')).join('\n').split(';').map(x=>x.trim()).filter(Boolean);
 await db.batch([...initial.map(sql=>({sql,args:[]})),{sql:`CREATE TABLE schema_migrations(version TEXT PRIMARY KEY,applied_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,args:[]},{sql:`INSERT INTO schema_migrations(version) VALUES('001_initial_schema')`,args:[]}],'write');
 await db.execute({sql:`INSERT INTO schools(id,name,city,country,ecological_region,latitude,longitude,data_status) VALUES('legacy-school','Okul','Ankara','Türkiye','İç Anadolu',39,32,'REAL')`});
 await db.execute({sql:`INSERT INTO users(id,name,email,password_hash,role,school_id,data_status) VALUES('legacy-student-user','Öğrenci','legacy@test.local','hash','STUDENT','legacy-school','REAL')`});
 await db.execute({sql:`INSERT INTO project_groups(id,school_id,name,grade_level,data_status) VALUES('legacy-group','legacy-school','Grup','5-6','REAL')`});
 await db.execute({sql:`INSERT INTO students(id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES('legacy-student','legacy-student-user','legacy-group','P-LEGACY','5-6',0,'REAL')`});
 await db.execute({sql:`INSERT INTO cores(id,code,name,description,central_question,icon_name) VALUES('legacy-core','LC','Core','Desc','Question','leaf')`});
 await db.execute({sql:`INSERT INTO activities(id,code,core_id,name,description,objective,level,duration_minutes,location,initial_curiosity,safety_notes,nature_ethics,backpack_items,day_number,data_status) VALUES('legacy-activity','LA','legacy-core','Act','Desc','Obj','5-6',30,'Field','Why','Safe','Ethic','[]',1,'REAL')`});
 await db.execute({sql:`INSERT INTO learning_dimensions(id,code,name,description) VALUES('legacy-dim','LD','Dim','Desc')`});
 await db.execute({sql:`INSERT INTO rubric_scores(id,student_id,activity_id,dimension_id,score) VALUES('legacy-rubric','legacy-student','legacy-activity','legacy-dim',3)`});
 await db.execute({sql:`INSERT INTO reflections(id,student_id,activity_id,learned,uncertain) VALUES('legacy-reflection','legacy-student','legacy-activity','Learned','Uncertain')`});
 await runMigrations();
 const rubric=await db.execute(`SELECT data_status FROM rubric_scores WHERE id='legacy-rubric'`);const reflection=await db.execute(`SELECT data_status FROM reflections WHERE id='legacy-reflection'`);
 if(rubric.rows[0]?.data_status!=='REAL'||reflection.rows[0]?.data_status!=='REAL')throw new Error(`Backfill failed: rubric=${rubric.rows[0]?.data_status}, reflection=${reflection.rows[0]?.data_status}`);
 const count=await db.execute(`SELECT COUNT(*) AS n FROM rubric_scores`);if(Number(count.rows[0]?.n)!==1)throw new Error('Migration altered legacy record count');
 console.log('PASS migration 002/003 backfill preserves REAL legacy research classifications and rows.');await db.close();
}
main().catch(e=>{console.error('Migration backfill test failed',e);process.exitCode=1;}).finally(()=>{try{fs.rmSync(dir,{recursive:true,force:true});}catch{}});

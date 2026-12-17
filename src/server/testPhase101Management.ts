import fs from 'fs';
import os from 'os';
import path from 'path';
const testDir=fs.mkdtempSync(path.join(os.tmpdir(),'dostluk-101-'));
process.env.TURSO_DATABASE_URL=`file:${path.join(testDir,'management.db')}`;
process.env.NODE_ENV='test';

async function main(){
 const [{db},{runMigrations},{seedDatabaseUsers},{createSession},{default:usersApi},{default:schoolsApi},{default:groupsApi},{default:activitiesApi},{default:plansApi},{default:exportDataApi},{default:loginApi}]=await Promise.all([
  import('../lib/db'),import('./migrate'),import('./seedUsers'),import('./auth'),import('../../server-routes/admin/users'),import('../../server-routes/admin/schools'),import('../../server-routes/admin/groups'),import('../../server-routes/admin/activities'),import('../../server-routes/activities/plans'),import('../../server-routes/admin/export-data'),import('../../server-routes/auth/login')
 ]);
 await runMigrations();await seedDatabaseUsers();
 const adminId='usr-admin-001';
 const call=async(handler:any,userId:string,method:string,body:any={},query:any={})=>{const token=await createSession(userId);const res:any={statusCode:200,body:null,status(n:number){this.statusCode=n;return this;},json(data:any){this.body=data;return this;},setHeader(){return this;}};await handler({method,headers:{cookie:`dostluk_session=${token}`},body,query},res);return res;};
 const expect=(label:string,actual:number,want:number)=>{if(actual!==want)throw new Error(`${label}: expected ${want}, got ${actual}`);console.log(`PASS ${label}`);};

 const schoolRes=await call(schoolsApi,adminId,'POST',{name:'Test Okulu B',city:'İzmir',ecologicalRegion:'Ege',latitude:38.4,longitude:27.1,dataStatus:'REAL'});expect('ADMIN creates school',schoolRes.statusCode,201);const schoolB=schoolRes.body.id;
 const createAdmin=await call(usersApi,adminId,'POST',{name:'Okul Yöneticisi',email:'schooladmin101@test.local',role:'SCHOOL_ADMIN',schoolId:'sch-001'});expect('ADMIN creates school admin',createAdmin.statusCode,201);const schoolAdmin=await db.execute(`SELECT id FROM users WHERE email='schooladmin101@test.local'`);const schoolAdminId=String(schoolAdmin.rows[0].id);
 const createTeacher=await call(usersApi,adminId,'POST',{name:'Öğretmen Test',email:'teacher101@test.local',role:'TEACHER',schoolId:'sch-001'});expect('ADMIN creates teacher and profile',createTeacher.statusCode,201);const teacher=await db.execute(`SELECT id FROM users WHERE email='teacher101@test.local'`);const teacherId=String(teacher.rows[0].id);
 const createForeign=await call(usersApi,adminId,'POST',{name:'Başka Okul',email:'teacherb101@test.local',role:'TEACHER',schoolId:schoolB});expect('ADMIN creates second-school teacher',createForeign.statusCode,201);
 const schoolAdminUsers=await call(usersApi,schoolAdminId,'GET',{},{});expect('SCHOOL_ADMIN sees own school teachers only',schoolAdminUsers.statusCode,200);if(schoolAdminUsers.body.users.some((u:any)=>u.school_id!== 'sch-001'||u.role!=='TEACHER'))throw new Error('SCHOOL_ADMIN received out-of-scope user');
 const crossSchool=await call(schoolsApi,schoolAdminId,'PATCH',{id:schoolB,name:'Yetkisiz'});expect('SCHOOL_ADMIN cannot update another school',crossSchool.statusCode,403);
 const teacherAdminDenied=await call(usersApi,teacherId,'GET');expect('TEACHER denied user management',teacherAdminDenied.statusCode,403);
 const student=await db.execute(`SELECT id FROM users WHERE role='STUDENT' LIMIT 1`);const studentDenied=await call(usersApi,String(student.rows[0].id),'GET');expect('STUDENT denied user management',studentDenied.statusCode,403);
 const group=await call(groupsApi,adminId,'POST',{name:'Test Grup',schoolId:'sch-001',gradeLevel:'5-6',dataStatus:'DEMO'});expect('ADMIN creates project group',group.statusCode,201);
 const assignment=await call(groupsApi,adminId,'PUT',{id:group.body.id,teacherUserId:teacherId});expect('ADMIN assigns teacher to group',assignment.statusCode,200);
 const teacherStudent=await call(usersApi,teacherId,'POST',{role:'STUDENT',groupId:group.body.id});expect('TEACHER adds anonymous student to own group',teacherStudent.statusCode,201);if(!/^P-[A-Z0-9]{5}$/.test(teacherStudent.body.participantCode))throw new Error('Generated participant code is invalid');
 const editTeacher=await call(usersApi,adminId,'PATCH',{id:teacherId,name:'Öğretmen Güncel',email:'teacher101@test.local',role:'TEACHER',schoolId:'sch-001'});expect('ADMIN edits teacher profile through real API',editTeacher.statusCode,200);
 const protectAdmin=await call(usersApi,adminId,'PATCH',{id:adminId,name:'Değiştirilmemeli'});expect('ADMIN account cannot be changed by management UI API',protectAdmin.statusCode,403);
 const loginRes:any={statusCode:200,body:null,status(n:number){this.statusCode=n;return this;},json(data:any){this.body=data;return this;},setHeader(){return this;}};await loginApi({method:'POST',headers:{},body:{email:teacherStudent.body.participantCode,password:teacherStudent.body.temporaryPassword}},loginRes);expect('STUDENT can log in by participant code',loginRes.statusCode,200);
 const activity=await call(activitiesApi,adminId,'POST',{code:'TEST-101',coreId:'core-001',name:'Test Etkinliği',description:'Açıklama',objective:'Amaç',level:'5-6',durationMinutes:45,location:'Saha',initialCuriosity:'Soru?',safetyNotes:'Güvenlik',natureEthics:'Canlıya zarar verme',materials:['Mezura'],dayNumber:1,dataStatus:'DEMO'});expect('ADMIN creates catalog activity',activity.statusCode,201);
 const editActivity=await call(activitiesApi,adminId,'PUT',{id:activity.body.id,name:'Düzenlenmiş Etkinlik',steps:[{title:'Gözle',description:'Canlıya dokunmadan gözlemle.'}]});expect('ADMIN edits catalog activity and steps',editActivity.statusCode,200);
 const planData={activityId:activity.body.id,schoolId:'sch-001',groupId:group.body.id,startsAt:'2027-04-26T08:00:00.000Z',endsAt:'2027-04-26T09:00:00.000Z'};
 const plan=await call(plansApi,teacherId,'POST',planData);expect('Assigned TEACHER schedules activity',plan.statusCode,201);
 const planUpdate=await call(plansApi,teacherId,'PUT',{id:plan.body.id,startsAt:'2027-04-26T10:00:00.000Z',endsAt:'2027-04-26T11:00:00.000Z',completionNotes:'Gerçekleşti'});expect('Assigned TEACHER updates schedule and completion details',planUpdate.statusCode,200);
 const collision=await call(plansApi,teacherId,'POST',{...planData,startsAt:'2027-04-26T10:30:00.000Z',endsAt:'2027-04-26T11:30:00.000Z'});expect('Overlapping school activity rejected',collision.statusCode,409);
 const unauthorizedPlan=await call(plansApi,teacherId,'POST',{...planData,groupId:'grp-002'});expect('TEACHER cannot schedule another group',unauthorizedPlan.statusCode,403);
 const listing=await call(plansApi,teacherId,'GET',{},{});expect('TEACHER reads own schedule',listing.statusCode,200);if(listing.body.plans.length!==1)throw new Error('Teacher schedule scope returned unexpected records');
 const groupB=await call(groupsApi,adminId,'POST',{name:'Araştırma Grubu',schoolId:schoolB,gradeLevel:'5-6',dataStatus:'REAL'});expect('ADMIN creates REAL research group',groupB.statusCode,201);
 const studentUser=await call(usersApi,adminId,'POST',{role:'STUDENT',schoolId:schoolB,groupId:groupB.body.id,dataStatus:'REAL'});expect('ADMIN creates research participant account',studentUser.statusCode,201);
 const studentRow=await db.execute({sql:`SELECT id FROM users WHERE role='STUDENT' AND school_id=? ORDER BY created_at DESC LIMIT 1`,args:[schoolB]});const studentUserId=String(studentRow.rows[0].id);const studentProfile=await db.execute({sql:`SELECT id FROM students WHERE user_id=?`,args:[studentUserId]});const researchStudentId=String(studentProfile.rows[0].id);
 await db.execute({sql:`UPDATE activities SET data_status='REAL' WHERE id=?`,args:[activity.body.id]});
 await db.execute({sql:`INSERT INTO questions(id,student_id,activity_id,core_id,question_text,day_number,data_status) VALUES('secret-question-101',?,?,'core-001',?,1,'REAL')`,args:[researchStudentId,activity.body.id,'=HYPERLINK("x") contact@example.org 0555 123 45 67']});
 const csvExport=await call(exportDataApi,adminId,'GET',{}, {dataset:'questions',format:'excel'});expect('ADMIN gets Excel-compatible REAL dataset',csvExport.statusCode,200);if(!csvExport.body.content.includes("'=HYPERLINK")||!csvExport.body.content.includes('[MASKED_EMAIL]')||csvExport.body.content.includes('secret-question-101')||csvExport.body.content.includes(researchStudentId))throw new Error('Export formula or identifier sanitization failed');
 for(const dataset of ['observations','measurements','reflections','instructor_observations','rubrics','activity_plans','map_points']){const exported=await call(exportDataApi,adminId,'GET',{}, {dataset,format:'json'});expect(`REAL export dataset ${dataset}`,exported.statusCode,200);if(exported.body.records.some((row:any)=>Object.keys(row).some((key:string)=>['id','student_id','teacher_id','school_id','email','name'].includes(key))))throw new Error(`Export ${dataset} contains internal identifiers`);}
 await db.close();console.log('AŞAMA 10.1 management/scheduling tests passed.');
}
main().catch(error=>{console.error('AŞAMA 10.1 MANAGEMENT TEST FAILED',error);process.exitCode=1;}).finally(()=>{try{fs.rmSync(testDir,{recursive:true,force:true});}catch{}});

import { randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { getManagementUser, writeAudit } from '../lib/adminSecurity';
import { canTeacherAccessGroup } from '../../src/server/dataAuthorization';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';
import { respondDatabaseError } from '../lib/databaseError';

export default async function handler(req:any,res:any){
 const user=await getManagementUser(req); if(!user)return res.status(401).json({error:'Oturum gerekli.'});
 try{
  if(req.method==='GET'){
   const {from='',to='',schoolId='',teacherId='',groupId='',status=''}=req.query||{};
   const clauses:string[]=[];const args:any[]=[];
   clauses.push(await demoVisibilityClause('p'),await demoVisibilityClause('a'),await demoVisibilityClause('s'),await demoVisibilityClause('u'));
   clauses.push(`(g.id IS NULL OR ${await demoVisibilityClause('g')})`);
   if(user.role==='SCHOOL_ADMIN') {clauses.push('p.school_id=?');args.push(user.school_id);}
   else if(user.role==='TEACHER') {clauses.push('p.teacher_user_id=?');args.push(user.id);}
   else if(user.role==='DEMO_VIEWER') {clauses.push("p.data_status='DEMO'");}
   else if(user.role==='STUDENT') {return res.status(403).json({error:'Takvim erişimi yok.'});}
   if(from){clauses.push('p.ends_at>=?');args.push(from);} if(to){clauses.push('p.starts_at<=?');args.push(to);}
   if(schoolId&&user.role==='ADMIN'){clauses.push('p.school_id=?');args.push(schoolId);} if(teacherId&&user.role==='ADMIN'){clauses.push('p.teacher_user_id=?');args.push(teacherId);} if(groupId){clauses.push('p.group_id=?');args.push(groupId);} if(status){clauses.push('p.status=?');args.push(status);}
   const rows=await db.execute({sql:`SELECT p.*,a.name AS activity_name,a.code AS activity_code,s.name AS school_name,g.name AS group_name,u.name AS teacher_name FROM activity_plans p JOIN activities a ON a.id=p.activity_id JOIN schools s ON s.id=p.school_id LEFT JOIN project_groups g ON g.id=p.group_id JOIN users u ON u.id=p.teacher_user_id ${clauses.length?'WHERE '+clauses.join(' AND '):''} ORDER BY p.starts_at LIMIT 1000`,args});
   return res.status(200).json({plans:rows.rows});
  }
  if(!['ADMIN','SCHOOL_ADMIN','TEACHER'].includes(user.role))return res.status(403).json({error:'Planlama yetkiniz yok.'});
  if(!['POST','PUT','PATCH'].includes(req.method))return res.status(405).json({error:'Method not allowed'});
  const b=req.body||{};const id=b.id||randomUUID();
  if(req.method==='POST'){
   const start=Date.parse(b.startsAt),end=Date.parse(b.endsAt);if(!b.activityId||!b.schoolId||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return res.status(400).json({error:'Etkinlik, okul ve geçerli başlangıç/bitiş zamanı gereklidir.'});
   if(user.role==='SCHOOL_ADMIN'&&b.schoolId!==user.school_id)return res.status(403).json({error:'Başka okul için plan oluşturulamaz.'});
   const activeSchool=await db.execute({sql:`SELECT is_active FROM schools WHERE id=?`,args:[b.schoolId]});if(!activeSchool.rows[0]||Number(activeSchool.rows[0].is_active)!==1)return res.status(400).json({error:'Aktif okul seçilmelidir.'});
   if(user.role==='TEACHER'&&(!b.groupId||!(await canTeacherAccessGroup(user,b.groupId))))return res.status(403).json({error:'Yalnızca yetkili grubunuz için plan oluşturabilirsiniz.'});
   const teacherId=user.role==='TEACHER'?user.id:(b.teacherUserId||user.id);
   const target=await db.execute({sql:`SELECT id,school_id,role,is_active FROM users WHERE id=?`,args:[teacherId]});if(!target.rows[0]||target.rows[0].role!=='TEACHER'||!target.rows[0].is_active||target.rows[0].school_id!==b.schoolId)return res.status(400).json({error:'Sorumlu öğretmen aynı okulda aktif olmalıdır.'});
   if(b.groupId){const group=await db.execute({sql:`SELECT id,school_id FROM project_groups WHERE id=?`,args:[b.groupId]});if(!group.rows[0]||group.rows[0].school_id!==b.schoolId)return res.status(400).json({error:'Grup seçilen okula ait olmalıdır.'});}
   const startsAt=new Date(start).toISOString(),endsAt=new Date(end).toISOString();
   const teacherCollision=await db.execute({sql:`SELECT id FROM activity_plans WHERE teacher_user_id=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`,args:[teacherId,endsAt,startsAt]});if(teacherCollision.rows.length)return res.status(409).json({error:'Sorumlu öğretmen bu saat aralığında başka bir uygulamaya atanmış.',conflictId:teacherCollision.rows[0].id});
   const collision=await db.execute({sql:`SELECT id FROM activity_plans WHERE school_id=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`,args:[b.schoolId,endsAt,startsAt]});if(collision.rows.length)return res.status(409).json({error:'Bu okul için saat aralığında başka etkinlik var.',conflictId:collision.rows[0].id});
   await db.execute({sql:`INSERT INTO activity_plans(id,activity_id,school_id,group_id,teacher_user_id,assistant_name,participant_group,starts_at,ends_at,status,notes,data_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,args:[id,b.activityId,b.schoolId,b.groupId||null,teacherId,b.assistantName||null,b.participantGroup||null,startsAt,endsAt,b.status||'PLANLANDI',b.notes||null,user.data_status]});
   await writeAudit(user.id,'activity_plan',id,'created',{school_id:b.schoolId,group_id:b.groupId||null});return res.status(201).json({id});
  }
  if(!b.id)return res.status(400).json({error:'Plan ID zorunludur.'});
  const existing=await db.execute({sql:`SELECT * FROM activity_plans WHERE id=?`,args:[b.id]});const p=existing.rows[0];if(!p)return res.status(404).json({error:'Plan bulunamadı.'});
  if(user.role==='SCHOOL_ADMIN'&&p.school_id!==user.school_id)return res.status(403).json({error:'Başka okul planı değiştirilemez.'});if(user.role==='TEACHER'&&(p.teacher_user_id!==user.id||!p.group_id||!(await canTeacherAccessGroup(user,p.group_id as string))))return res.status(403).json({error:'Bu planı değiştirme yetkiniz yok.'});
  const status=b.status;if(status&&!['PLANLANDI','DEVAM_EDIYOR','TAMAMLANDI','IPTAL'].includes(status))return res.status(400).json({error:'Geçersiz durum.'});
  const schoolId=b.schoolId??p.school_id,activityId=b.activityId??p.activity_id,groupId=b.groupId===undefined?p.group_id:b.groupId,teacherId=b.teacherUserId??p.teacher_user_id;
  if(user.role==='TEACHER'&&(schoolId!==p.school_id||teacherId!==user.id||groupId!==p.group_id))return res.status(403).json({error:'Öğretmen planın okul, sorumlu ve grup ilişkisini değiştiremez.'});
  if(user.role==='SCHOOL_ADMIN'&&schoolId!==user.school_id)return res.status(403).json({error:'Başka okul için plan güncellenemez.'});
  const startMs=b.startsAt?Date.parse(b.startsAt):Date.parse(String(p.starts_at)),endMs=b.endsAt?Date.parse(b.endsAt):Date.parse(String(p.ends_at));if(!Number.isFinite(startMs)||!Number.isFinite(endMs)||endMs<=startMs)return res.status(400).json({error:'Geçerli tarih aralığı girin; bitiş başlangıçtan sonra olmalıdır.'});
  const school=await db.execute({sql:`SELECT is_active FROM schools WHERE id=?`,args:[schoolId]});if(!school.rows[0]||Number(school.rows[0].is_active)!==1)return res.status(400).json({error:'Aktif okul seçilmelidir.'});
  const activity=await db.execute({sql:`SELECT id FROM activities WHERE id=?`,args:[activityId]});if(!activity.rows.length)return res.status(400).json({error:'Etkinlik bulunamadı.'});
  const teacher=await db.execute({sql:`SELECT id,school_id,role,is_active FROM users WHERE id=?`,args:[teacherId]});if(!teacher.rows[0]||teacher.rows[0].role!=='TEACHER'||Number(teacher.rows[0].is_active)!==1||teacher.rows[0].school_id!==schoolId)return res.status(400).json({error:'Sorumlu öğretmen aynı okulda aktif olmalıdır.'});
  if(groupId){const group=await db.execute({sql:`SELECT id,school_id FROM project_groups WHERE id=?`,args:[groupId]});if(!group.rows[0]||group.rows[0].school_id!==schoolId)return res.status(400).json({error:'Grup seçilen okula ait olmalıdır.'});if(user.role==='TEACHER'&&!await canTeacherAccessGroup(user,String(groupId)))return res.status(403).json({error:'Gruba erişim yetkiniz yok.'});}
  const start=new Date(startMs).toISOString(),end=new Date(endMs).toISOString();
  if((status??String(p.status))!=='IPTAL'){
   const teacherCollision=await db.execute({sql:`SELECT id FROM activity_plans WHERE teacher_user_id=? AND id!=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`,args:[teacherId,b.id,end,start]});if(teacherCollision.rows.length)return res.status(409).json({error:'Sorumlu öğretmen bu saatte başka bir uygulamaya atanmış.',conflictId:teacherCollision.rows[0].id});
   const collision=await db.execute({sql:`SELECT id FROM activity_plans WHERE school_id=? AND id!=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`,args:[schoolId,b.id,end,start]});if(collision.rows.length)return res.status(409).json({error:'Okul takviminde saat çakışması var.',conflictId:collision.rows[0].id});
  }
  await db.execute({sql:`UPDATE activity_plans SET activity_id=?,school_id=?,group_id=?,teacher_user_id=?,starts_at=?,ends_at=?,status=COALESCE(?,status),notes=COALESCE(?,notes),completion_notes=COALESCE(?,completion_notes),updated_at=CURRENT_TIMESTAMP WHERE id=?`,args:[activityId,schoolId,groupId||null,teacherId,start,end,status??null,b.notes??null,b.completionNotes??null,b.id]});await writeAudit(user.id,'activity_plan',b.id,'updated',{status:status||null,school_id:schoolId,group_id:groupId||null});return res.status(200).json({success:true});
 }catch(error:any){return respondDatabaseError('ACTIVITY_PLANS',error,res);}
}

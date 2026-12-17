import { randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { getManagementUser, writeAudit } from '../lib/adminSecurity';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';

export default async function handler(req:any,res:any){
 const actor=await getManagementUser(req);if(!actor)return res.status(401).json({error:'Oturum gerekli.'});if(!['ADMIN','SCHOOL_ADMIN'].includes(actor.role))return res.status(403).json({error:'Grup yönetimi yetkiniz yok.'});
 try{
  if(req.method==='GET'){
   if(actor.role==='SCHOOL_ADMIN'&&!actor.school_id)return res.status(403).json({error:'Okul kapsamı tanımlı değil.'});
   const school=actor.role==='SCHOOL_ADMIN'?actor.school_id:req.query?.schoolId;
   const gv=await demoVisibilityClause('g');const sv=await demoVisibilityClause('st');const clauses=[gv,await demoVisibilityClause('s'),`(u.id IS NULL OR ${await demoVisibilityClause('u')})`];const args:any[]=[];if(school){clauses.push('g.school_id=?');args.push(school)}const result=await db.execute({sql:`SELECT g.id,g.school_id,g.teacher_id,g.name,g.grade_level,g.data_status,t.user_id AS teacher_user_id,u.name AS teacher_name,s.name AS school_name,(SELECT COUNT(*) FROM students st WHERE st.group_id=g.id AND ${sv}) AS student_count FROM project_groups g JOIN schools s ON s.id=g.school_id LEFT JOIN teachers t ON t.id=g.teacher_id LEFT JOIN users u ON u.id=t.user_id WHERE ${clauses.join(' AND ')} ORDER BY s.name,g.name`,args});return res.status(200).json({groups:result.rows});
  }
  if(req.method==='POST'){
   const b=req.body||{};if(!b.name?.trim()||!b.schoolId||!['5-6','7-8'].includes(b.gradeLevel))return res.status(400).json({error:'Grup adı, okul ve sınıf düzeyi zorunludur.'});if(actor.role==='SCHOOL_ADMIN'&&b.schoolId!==actor.school_id)return res.status(403).json({error:'Başka okulda grup oluşturulamaz.'});
   const activeSchool=await db.execute({sql:`SELECT is_active FROM schools WHERE id=?`,args:[b.schoolId]});if(!activeSchool.rows[0]||Number(activeSchool.rows[0].is_active)!==1)return res.status(400).json({error:'Aktif okul seçilmelidir.'});
   const id=randomUUID();await db.execute({sql:`INSERT INTO project_groups(id,school_id,teacher_id,name,grade_level,data_status) VALUES(?,?,NULL,?,?,?)`,args:[id,b.schoolId,b.name.trim(),b.gradeLevel,b.dataStatus||'DEMO']});await writeAudit(actor.id,'group',id,'created',{school_id:b.schoolId});return res.status(201).json({id});
  }
  if(req.method==='PUT'){
   const b=req.body||{};if(!b.id)return res.status(400).json({error:'Grup ID zorunludur.'});const row=await db.execute({sql:`SELECT school_id FROM project_groups WHERE id=?`,args:[b.id]});if(!row.rows[0])return res.status(404).json({error:'Grup bulunamadı.'});if(actor.role==='SCHOOL_ADMIN'&&row.rows[0].school_id!==actor.school_id)return res.status(403).json({error:'Başka okul grubu değiştirilemez.'});
   if(b.teacherUserId!==undefined){let teacherId=null;if(b.teacherUserId){const t=await db.execute({sql:`SELECT t.id FROM teachers t JOIN users u ON u.id=t.user_id WHERE t.user_id=? AND u.school_id=? AND u.role='TEACHER' AND u.is_active=1`,args:[b.teacherUserId,row.rows[0].school_id]});if(!t.rows[0])return res.status(400).json({error:'Öğretmen aynı okulda aktif olmalıdır.'});teacherId=t.rows[0].id;}await db.execute({sql:`UPDATE project_groups SET teacher_id=? WHERE id=?`,args:[teacherId,b.id]});}
   if(b.name||b.gradeLevel)await db.execute({sql:`UPDATE project_groups SET name=COALESCE(?,name),grade_level=COALESCE(?,grade_level) WHERE id=?`,args:[b.name?.trim()||null,b.gradeLevel||null,b.id]});await writeAudit(actor.id,'group',b.id,'updated');return res.status(200).json({success:true});
  }
  return res.status(405).json({error:'Method not allowed'});
 }catch{return res.status(500).json({error:'Grup işlemi tamamlanamadı.'});}
}

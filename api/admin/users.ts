import { randomBytes, randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { hashPassword } from '../../src/server/auth';
import { canManageSchool, getManagementUser, temporaryPassword, writeAudit } from '../lib/adminSecurity';
import { canTeacherAccessGroup } from '../../src/server/dataAuthorization';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';
import { respondDatabaseError } from '../lib/databaseError';

const ROLES = ['ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'DEMO_VIEWER'];

export default async function handler(req: any, res: any) {
  const actor = await getManagementUser(req);
  if (!actor) return res.status(401).json({ error: 'Oturum gerekli.' });
  if (!['ADMIN', 'SCHOOL_ADMIN','TEACHER'].includes(actor.role)) return res.status(403).json({ error: 'Kullanıcı yönetimi yetkiniz yok.' });

  try {
    if (req.method === 'GET') {
      if(actor.role==='TEACHER')return res.status(403).json({error:'Öğretmen kullanıcı listesini yönetemez.'});
      const { q = '', role = '', schoolId = '', active = '', auditUserId = '' } = req.query || {};
      if (auditUserId) {
        if (actor.role !== 'ADMIN') return res.status(403).json({ error: 'İşlem geçmişi yalnızca sistem yöneticisine açıktır.' });
        const logs = await db.execute({ sql: `SELECT a.id,a.actor_user_id,a.target_type,a.target_id,a.action,a.metadata_json,a.created_at, actor.name AS actor_name FROM audit_logs a LEFT JOIN users actor ON actor.id=a.actor_user_id WHERE a.target_type='user' AND a.target_id=? ORDER BY a.created_at DESC LIMIT 100`, args: [auditUserId] });
        return res.status(200).json({ audit: logs.rows });
      }
      const clauses: string[] = [];
      const args: any[] = [];
      clauses.push(await demoVisibilityClause('u'));
      clauses.push(`(s.id IS NULL OR ${await demoVisibilityClause('s')})`);
      if (actor.role === 'SCHOOL_ADMIN') { if (!actor.school_id) return res.status(403).json({ error: 'Okul kapsamı tanımlı değil.' }); clauses.push('u.school_id = ? AND u.role = \'TEACHER\''); args.push(actor.school_id); }
      if (q) { clauses.push('(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)'); args.push(`%${String(q).toLowerCase()}%`, `%${String(q).toLowerCase()}%`); }
      if (role && ROLES.includes(role)) { clauses.push('u.role = ?'); args.push(role); }
      if (schoolId && actor.role === 'ADMIN') { clauses.push('u.school_id = ?'); args.push(schoolId); }
      if (active === '0' || active === '1') { clauses.push('u.is_active = ?'); args.push(Number(active)); }
      const result = await db.execute({ sql: `SELECT u.id,u.name,u.email,u.role,u.school_id,u.grade_level,u.data_status,u.is_active,u.created_at,s.name AS school_name,pm.participant_code FROM users u LEFT JOIN schools s ON s.id=u.school_id LEFT JOIN students st ON st.user_id=u.id LEFT JOIN student_participant_map pm ON pm.student_id=st.id ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY u.name LIMIT 500`, args });
      return res.status(200).json({ users: result.rows });
    }

    if (req.method === 'POST') {
      const { name, email, role, schoolId, gradeLevel, groupId, dataStatus:requestedStatus = 'DEMO' } = req.body || {};
      if(actor.role==='TEACHER'&&(role!=='STUDENT'||!groupId||!(await canTeacherAccessGroup(actor,groupId))))return res.status(403).json({error:'Öğretmen yalnızca kendi grubuna öğrenci ekleyebilir.'});
      const targetSchool = actor.role === 'ADMIN' ? (schoolId || null) : actor.school_id;
      const dataStatus=actor.role==='ADMIN'?requestedStatus:actor.data_status;
      if (!ROLES.includes(role) || (role!=='STUDENT'&&(!name?.trim()||!email?.trim()))) return res.status(400).json({ error: 'Ad, e-posta ve geçerli rol zorunludur. Öğrenci hesabında kişisel ad ve e-posta alınmaz.' });
      if (actor.role === 'SCHOOL_ADMIN' && role !== 'TEACHER') return res.status(403).json({ error: 'Okul yöneticisi yalnızca öğretmen oluşturabilir.' });
      if (role !== 'ADMIN' && !targetSchool) return res.status(400).json({ error: 'Okul seçilmelidir.' });
      if(targetSchool){const school=await db.execute({sql:`SELECT is_active FROM schools WHERE id=?`,args:[targetSchool]});if(!school.rows[0]||Number(school.rows[0].is_active)!==1)return res.status(400).json({error:'Aktif okul seçilmelidir.'});}
      if (!['REAL','DEMO','SYNTHETIC','TEST'].includes(dataStatus)) return res.status(400).json({ error: 'Geçersiz veri statüsü.' });
      let participantCode: string | null = null;let participantGrade=gradeLevel||null;
      if(role==='STUDENT'){
        if(!groupId)return res.status(400).json({error:'Öğrenci hesabı için proje grubu seçilmelidir.'});
        const group=await db.execute({sql:`SELECT id,school_id,grade_level FROM project_groups WHERE id=?`,args:[groupId]});if(!group.rows[0]||group.rows[0].school_id!==targetSchool)return res.status(400).json({error:'Grup seçilen okula ait olmalıdır.'});participantGrade=group.rows[0].grade_level as string;
        for(let attempt=0;attempt<5&&!participantCode;attempt++){const code=`P-${randomBytes(4).toString('hex').slice(0,5).toUpperCase()}`;const exists=await db.execute({sql:`SELECT 1 FROM student_participant_map WHERE participant_code=?`,args:[code]});if(!exists.rows.length)participantCode=code;}
        if(!participantCode)return res.status(500).json({error:'Katılımcı kodu oluşturulamadı.'});
      }
      const targetName=role==='STUDENT'?`Katılımcı ${participantCode}`:name.trim();const targetEmail=role==='STUDENT'?`${participantCode!.toLowerCase()}@participant.invalid`:email.trim().toLowerCase();
      const id = randomUUID();
      const password = temporaryPassword();
      await db.execute({ sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,grade_level,data_status,is_active) VALUES (?,?,?,?,?,?,?,?,1)`, args: [id, targetName, targetEmail, hashPassword(password), role, targetSchool, participantGrade, dataStatus] });
      if (role === 'TEACHER') await db.execute({ sql: `INSERT INTO teachers (id,user_id,branch,role,data_status) VALUES (?,?,?,'Teacher',?)`, args: [randomUUID(), id, 'Belirtilmedi', dataStatus] });
      if(role==='STUDENT'){const studentId=randomUUID();await db.execute({sql:`INSERT INTO students(id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES(?,?,?,?,?,0,?)`,args:[studentId,id,groupId,participantCode,participantGrade,dataStatus]});await db.execute({sql:`INSERT INTO student_participant_map(student_id,participant_code) VALUES(?,?)`,args:[studentId,participantCode]});}
      await writeAudit(actor.id, 'user', id, 'created', { role, school_id: targetSchool });
      return res.status(201).json({ user: { id, name: targetName, email: targetEmail, role, school_id: targetSchool, participant_code:participantCode }, temporaryPassword: password, ...(participantCode?{participantCode}: {}) });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      if(actor.role==='TEACHER')return res.status(403).json({error:'Öğretmen yönetim işlemi yapamaz.'});
      const { id, action, name, email, role, schoolId, gradeLevel, isActive, groupId } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Kullanıcı ID zorunludur.' });
      const found = await db.execute({ sql: `SELECT id,role,school_id FROM users WHERE id=?`, args: [id] });
      const target = found.rows[0];
      if (!target) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
      if (target.role === 'ADMIN' && id !== actor.id) return res.status(403).json({ error: 'Başka bir ADMIN hesabı bu ekrandan değiştirilemez.' });
      if (target.role === 'ADMIN') return res.status(403).json({ error: 'Mevcut ADMIN hesabı bu arayüzden değiştirilemez.' });
      if (!canManageSchool(actor, target.school_id as string | null)) return res.status(403).json({ error: 'Başka okul kullanıcısı yönetilemez.' });
      if (actor.role === 'SCHOOL_ADMIN' && target.role !== 'TEACHER') return res.status(403).json({ error: 'Okul yöneticisi yalnızca öğretmenleri yönetebilir.' });
      if (actor.role === 'SCHOOL_ADMIN' && (id === actor.id || (role && role !== 'TEACHER') || (schoolId && schoolId !== actor.school_id))) return res.status(403).json({ error: 'Okul yöneticisi yalnızca kendi okulundaki öğretmenleri yönetebilir.' });

      if (action === 'reset-password') {
        if (target.role === 'ADMIN') return res.status(403).json({ error: 'ADMIN parolası bu işlemle sıfırlanamaz.' });
        const password = temporaryPassword();
        await db.execute({ sql: `UPDATE users SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [hashPassword(password), id] });
        await db.execute({ sql: `DELETE FROM sessions WHERE user_id=?`, args: [id] });
        await writeAudit(actor.id, 'user', id, 'password_reset');
        return res.status(200).json({ temporaryPassword: password });
      }
      if (action === 'assign-group') {
        if (!['TEACHER','STUDENT'].includes(String(target.role)) || !groupId) return res.status(400).json({ error: 'Öğretmen/öğrenci ve grup seçilmelidir.' });
        const group = await db.execute({ sql: `SELECT id,school_id FROM project_groups WHERE id=?`, args: [groupId] });
        if (!group.rows[0] || group.rows[0].school_id !== target.school_id) return res.status(403).json({ error: 'Grup öğretmenin okuluna ait olmalıdır.' });
        if(target.role==='STUDENT'){await db.execute({sql:`UPDATE students SET group_id=?,grade_level=(SELECT grade_level FROM project_groups WHERE id=?) WHERE user_id=?`,args:[groupId,groupId,id]});await writeAudit(actor.id,'user',id,'group_assigned',{group_id:groupId});return res.status(200).json({success:true});}
        const teacher = await db.execute({ sql: `SELECT id FROM teachers WHERE user_id=?`, args: [id] });
        if (!teacher.rows[0]) return res.status(409).json({ error: 'Öğretmen profili bulunamadı.' });
        await db.execute({ sql: `UPDATE project_groups SET teacher_id=? WHERE id=?`, args: [teacher.rows[0].id, groupId] });
        await writeAudit(actor.id, 'user', id, 'group_assigned', { group_id: groupId });
        return res.status(200).json({ success: true });
      }

      const nextRole = role || target.role;
      const nextSchool = actor.role === 'SCHOOL_ADMIN' ? actor.school_id : (schoolId === undefined ? target.school_id : schoolId);
      if (!ROLES.includes(nextRole as string)) return res.status(400).json({ error: 'Geçersiz rol.' });
      if (actor.role === 'SCHOOL_ADMIN' && nextRole !== 'TEACHER') return res.status(403).json({ error: 'Okul yöneticisi rol yükseltemez.' });
      if (nextRole !== 'ADMIN' && !nextSchool) return res.status(400).json({ error: 'Bu rol için okul zorunludur.' });
      if(nextSchool){const school=await db.execute({sql:`SELECT is_active FROM schools WHERE id=?`,args:[nextSchool]});if(!school.rows[0]||Number(school.rows[0].is_active)!==1)return res.status(400).json({error:'Aktif okul seçilmelidir.'});}
      if(nextRole==='STUDENT'){const studentProfile=await db.execute({sql:`SELECT id FROM students WHERE user_id=?`,args:[id]});if(!studentProfile.rows[0])return res.status(409).json({error:'Öğrenci rolü için anonim katılımcı profili oluşturulmalıdır.'});}
      if(target.role==='TEACHER'&&nextRole==='TEACHER'&&nextSchool!==target.school_id){await db.execute({sql:`UPDATE project_groups SET teacher_id=NULL WHERE teacher_id IN (SELECT id FROM teachers WHERE user_id=?)`,args:[id]});}
      if(target.role==='TEACHER'&&nextRole!=='TEACHER'){await db.execute({sql:`UPDATE project_groups SET teacher_id=NULL WHERE teacher_id IN (SELECT id FROM teachers WHERE user_id=?)`,args:[id]});}
      await db.execute({ sql: `UPDATE users SET name=COALESCE(?,name),email=COALESCE(?,email),role=?,school_id=?,grade_level=COALESCE(?,grade_level),is_active=COALESCE(?,is_active),updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [name?.trim() || null, email?.trim()?.toLowerCase() || null, nextRole, nextSchool, gradeLevel || null, isActive === undefined ? null : Number(Boolean(isActive)), id] });
      if(nextRole==='TEACHER'){const teacherProfile=await db.execute({sql:`SELECT id FROM teachers WHERE user_id=?`,args:[id]});if(!teacherProfile.rows.length)await db.execute({sql:`INSERT INTO teachers(id,user_id,branch,role,data_status) VALUES(?,?,?,'Teacher',?)`,args:[randomUUID(),id,'Belirtilmedi',String(target.data_status||'DEMO')]});}
      if (isActive === false) await db.execute({ sql: `DELETE FROM sessions WHERE user_id=?`, args: [id] });
      await writeAudit(actor.id, 'user', id, isActive === false ? 'deactivated' : 'updated', { role: nextRole, school_id: nextSchool });
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    if (String(error?.message || '').includes('UNIQUE')) return res.status(409).json({ error: 'Bu e-posta zaten kayıtlı.' });
    return respondDatabaseError('ADMIN_USERS',error,res);
  }
}

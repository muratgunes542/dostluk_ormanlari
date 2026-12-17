import { randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { canManageSchool, getManagementUser, writeAudit } from '../lib/adminSecurity';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';
import { respondDatabaseError } from '../lib/databaseError';

export default async function handler(req: any, res: any) {
  const actor = await getManagementUser(req);
  if (!actor) return res.status(401).json({ error: 'Oturum gerekli.' });
  if (!['ADMIN', 'SCHOOL_ADMIN'].includes(actor.role)) return res.status(403).json({ error: 'Okul yönetimi yetkiniz yok.' });
  try {
    if (req.method === 'GET') {
      if (actor.role === 'SCHOOL_ADMIN' && !actor.school_id) return res.status(403).json({ error: 'Okul kapsamı tanımlı değil.' });
      const id = req.query?.id;
      const where = actor.role === 'SCHOOL_ADMIN' ? actor.school_id : id;
      const schoolVisible=await demoVisibilityClause('s');const groupVisible=await demoVisibilityClause('g');const userVisible=await demoVisibilityClause('u');const planVisible=await demoVisibilityClause('p');
      const result = await db.execute({
        sql: `SELECT s.*, (SELECT COUNT(*) FROM users u WHERE u.school_id=s.id AND u.role='TEACHER' AND u.is_active=1 AND ${userVisible}) AS teacher_count, (SELECT COUNT(*) FROM project_groups g WHERE g.school_id=s.id AND ${groupVisible}) AS group_count, (SELECT COUNT(*) FROM students st JOIN project_groups g ON st.group_id=g.id WHERE g.school_id=s.id AND ${groupVisible} AND ${await demoVisibilityClause('st')}) AS student_count, (SELECT COUNT(*) FROM activity_plans p WHERE p.school_id=s.id AND ${planVisible}) AS plan_count FROM schools s WHERE ${schoolVisible}${where ? ' AND s.id=?' : ''} ORDER BY s.name`,
        args: where ? [where] : []
      });
      if (id && !result.rows.length) return res.status(404).json({ error: 'Okul bulunamadı.' });
      if (id) {
        const schoolId = String(result.rows[0].id);
        const [groups, teachers, plans] = await Promise.all([
          db.execute({ sql: `SELECT id,name,grade_level,data_status FROM project_groups WHERE school_id=? AND ${groupVisible} ORDER BY name`, args: [schoolId] }),
          db.execute({ sql: `SELECT id,name,email,is_active FROM users WHERE school_id=? AND role='TEACHER' AND ${userVisible} ORDER BY name`, args: [schoolId] }),
          db.execute({ sql: `SELECT p.id,p.starts_at,p.ends_at,p.status,a.name AS activity_name,u.name AS teacher_name FROM activity_plans p JOIN activities a ON a.id=p.activity_id JOIN users u ON u.id=p.teacher_user_id WHERE p.school_id=? AND ${planVisible} ORDER BY p.starts_at DESC LIMIT 100`, args: [schoolId] })
        ]);
        return res.status(200).json({ school: result.rows[0], groups: groups.rows, teachers: teachers.rows, plans: plans.rows });
      }
      return res.status(200).json({ schools: result.rows });
    }
    if (req.method === 'POST') {
      if (actor.role !== 'ADMIN') return res.status(403).json({ error: 'Yalnızca ADMIN okul oluşturabilir.' });
      const { name, city, country = 'Türkiye', ecologicalRegion, latitude, longitude, dataStatus = 'DEMO' } = req.body || {};
      const lat = Number(latitude), lon = Number(longitude);
      if (!name?.trim() || !city?.trim() || !ecologicalRegion?.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return res.status(400).json({ error: 'Okul adı, il, ekolojik bölge ve geçerli koordinatlar zorunludur.' });
      if (!['REAL','DEMO','SYNTHETIC','TEST'].includes(dataStatus)) return res.status(400).json({ error: 'Geçersiz veri statüsü.' });
      const id = randomUUID();
      await db.execute({ sql: `INSERT INTO schools(id,name,city,country,ecological_region,latitude,longitude,data_status,is_active) VALUES(?,?,?,?,?,?,?,?,1)`, args: [id,name.trim(),city.trim(),country,ecologicalRegion.trim(),lat,lon,dataStatus] });
      await writeAudit(actor.id, 'school', id, 'created', { data_status: dataStatus });
      return res.status(201).json({ id });
    }
    if (req.method === 'PUT' || req.method === 'PATCH') {
      const { id, name, city, country, ecologicalRegion, latitude, longitude, isActive } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Okul ID zorunludur.' });
      if (!canManageSchool(actor, id)) return res.status(403).json({ error: 'Başka okul yönetilemez.' });
      if (actor.role === 'SCHOOL_ADMIN' && isActive !== undefined) return res.status(403).json({ error: 'Okul yöneticisi okul durumunu değiştiremez.' });
      const lat = latitude === undefined ? null : Number(latitude), lon = longitude === undefined ? null : Number(longitude);
      if (latitude !== undefined && (!Number.isFinite(lat) || lat! < -90 || lat! > 90)) return res.status(400).json({ error: 'Enlem geçersiz.' });
      if (longitude !== undefined && (!Number.isFinite(lon) || lon! < -180 || lon! > 180)) return res.status(400).json({ error: 'Boylam geçersiz.' });
      const result = await db.execute({ sql: `UPDATE schools SET name=COALESCE(?,name),city=COALESCE(?,city),country=COALESCE(?,country),ecological_region=COALESCE(?,ecological_region),latitude=COALESCE(?,latitude),longitude=COALESCE(?,longitude),is_active=COALESCE(?,is_active),updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [name?.trim() || null,city?.trim() || null,country || null,ecologicalRegion?.trim() || null,lat,lon,isActive === undefined ? null : Number(Boolean(isActive)),id] });
      if (Number(result.rowsAffected) === 0) return res.status(404).json({ error: 'Okul bulunamadı.' });
      await writeAudit(actor.id, 'school', id, isActive === false ? 'deactivated' : 'updated');
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error:any) {
    return respondDatabaseError('ADMIN_SCHOOLS',error,res);
  }
}

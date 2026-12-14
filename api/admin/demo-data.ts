import { createHash, randomBytes, randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { getManagementUser } from '../lib/adminSecurity';

const tables = ['measurements','observations','predictions','questions','reflections','rubric_scores','instructor_observations','map_points','activity_plans','students','project_groups','teachers','activities','users','schools'] as const;
const purgeOrder = ['measurements','observations','predictions','questions','reflections','rubric_scores','instructor_observations','map_points','activity_plans','students','project_groups','teachers','activities','users','schools'] as const;
const confirmationText = 'DEMO VERİLERİNİ KALICI OLARAK TEMİZLE';
const protectedStudent=(alias:string)=>`${alias}.data_status<>'DEMO' OR EXISTS (SELECT 1 FROM questions q WHERE q.student_id=${alias}.id AND q.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM predictions p WHERE p.student_id=${alias}.id AND p.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM observations o WHERE o.student_id=${alias}.id AND o.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM rubric_scores r WHERE r.student_id=${alias}.id AND r.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM reflections r WHERE r.student_id=${alias}.id AND r.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM instructor_observations i WHERE i.student_id=${alias}.id AND i.data_status<>'DEMO')`;
function purgeGuard(table:string):string {
  if(table==='students')return ` AND NOT (${protectedStudent('students')})`;
  if(table==='users')return ` AND role <> 'ADMIN' AND NOT EXISTS (SELECT 1 FROM students st WHERE st.user_id=users.id AND (${protectedStudent('st')})) AND NOT EXISTS (SELECT 1 FROM teachers t WHERE t.user_id=users.id AND (t.data_status<>'DEMO' OR EXISTS (SELECT 1 FROM project_groups g WHERE g.teacher_id=t.id AND g.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM activity_plans p WHERE p.teacher_user_id=users.id AND p.data_status<>'DEMO'))) AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.teacher_user_id=users.id AND p.data_status<>'DEMO')`;
  if(table==='schools')return ` AND NOT EXISTS (SELECT 1 FROM users u WHERE u.school_id=schools.id AND (u.data_status<>'DEMO' OR u.role='ADMIN' OR EXISTS (SELECT 1 FROM activity_plans p WHERE p.teacher_user_id=u.id AND p.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM teachers t JOIN project_groups tg ON tg.teacher_id=t.id WHERE t.user_id=u.id AND tg.data_status<>'DEMO'))) AND NOT EXISTS (SELECT 1 FROM project_groups g WHERE g.school_id=schools.id AND (g.data_status<>'DEMO' OR EXISTS (SELECT 1 FROM students st WHERE st.group_id=g.id AND (${protectedStudent('st')})) OR EXISTS (SELECT 1 FROM activity_plans pg WHERE pg.group_id=g.id AND pg.data_status<>'DEMO'))) AND NOT EXISTS (SELECT 1 FROM map_points m WHERE m.school_id=schools.id AND m.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.school_id=schools.id AND p.data_status<>'DEMO')`;
  if(table==='project_groups')return ` AND NOT EXISTS (SELECT 1 FROM students st WHERE st.group_id=project_groups.id AND (${protectedStudent('st')})) AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.group_id=project_groups.id AND p.data_status<>'DEMO')`;
  if(table==='activities')return " AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.activity_id=activities.id AND p.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM questions q WHERE q.activity_id=activities.id AND q.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM predictions p WHERE p.activity_id=activities.id AND p.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM observations o WHERE o.activity_id=activities.id AND o.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM rubric_scores r WHERE r.activity_id=activities.id AND r.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM reflections r WHERE r.activity_id=activities.id AND r.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM instructor_observations i WHERE i.activity_id=activities.id AND i.data_status<>'DEMO')";
  return '';
}

async function counts(client:any=db) {
  const output:Record<string,number> = {};
  for (const table of tables) {
    const result = await client.execute(`SELECT COUNT(*) AS count FROM ${table} WHERE data_status='DEMO'${purgeGuard(table)}`);
    output[table] = Number(result.rows[0]?.count || 0);
  }
  return output;
}
async function realFingerprint(client:any=db) {
  const hash=createHash('sha256');
  for(const table of tables){const result=await client.execute(`SELECT * FROM ${table} WHERE data_status='REAL' ORDER BY id`);for(const row of result.rows)hash.update(`${table}\0${JSON.stringify(row)}\n`);}
  return hash.digest('hex');
}

export default async function handler(req:any,res:any) {
  const user=await getManagementUser(req);
  if(!user)return res.status(401).json({error:'Oturum gerekli.'});
  if(user.role!=='ADMIN')return res.status(403).json({error:'Bu işlem yalnızca ADMIN yetkisindedir.'});
  let activeTx:any=null;
  try {
    await db.execute('SELECT is_visible FROM demo_environment_settings WHERE id=1');
    if(req.method==='GET') {
      const current=await db.execute('SELECT is_visible,updated_at FROM demo_environment_settings WHERE id=1');
      const tableCounts=await counts();
      const token=randomBytes(24).toString('hex');
      await db.execute({sql:'INSERT INTO demo_purge_previews(token_hash,actor_user_id,counts_json,expires_at) VALUES(?,?,?,?)',args:[createHash('sha256').update(token).digest('hex'),user.id,JSON.stringify(tableCounts),Date.now()+5*60_000]});
      return res.status(200).json({dataStatus:'DEMO',visibility:current.rows[0]?.is_visible===1?'VISIBLE':'HIDDEN',counts:tableCounts,confirmationToken:token,confirmationExpiresInSeconds:300,confirmationText});
    }
    if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
    const action=String(req.body?.action||'');
    if(action==='hide'||action==='show') {
      const visible=action==='show'?1:0;
      await db.execute({sql:'UPDATE demo_environment_settings SET is_visible=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=1',args:[visible,user.id]});
      await db.execute({sql:'INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,metadata_json) VALUES (?,?,?,?,?,?)',args:[randomUUID(),user.id,'demo_environment','1',action==='hide'?'HIDE_DEMO':'SHOW_DEMO',JSON.stringify({visibility:visible?'VISIBLE':'HIDDEN'})]});
      return res.status(200).json({visibility:visible?'VISIBLE':'HIDDEN'});
    }
    if(action!=='purge')return res.status(400).json({error:'Geçersiz işlem.'});
    if(process.env.NODE_ENV==='production'&&(process.env.ENABLE_DEMO_PURGE!=='true'||process.env.DEMO_PURGE_SECURITY_APPROVAL!=='true'))return res.status(403).json({error:'Production ortamında DEMO temizleme varsayılan olarak kapalıdır; ayrı güvenlik onayı etkinleştirilmemiş.'});
    if(req.body?.confirmationText!==confirmationText||req.body?.confirmAgain!==true)return res.status(400).json({error:'Yönetici onayı ve tekrar doğrulama gerekli.'});
    activeTx=await db.transaction('write');
    const token=String(req.body?.confirmationToken||'');const tokenHash=createHash('sha256').update(token).digest('hex');const preview=await activeTx.execute({sql:'SELECT actor_user_id,counts_json,expires_at,used_at FROM demo_purge_previews WHERE token_hash=?',args:[tokenHash]});const confirmation=preview.rows[0];
    if(!confirmation||confirmation.actor_user_id!==user.id||confirmation.used_at||Number(confirmation.expires_at)<Date.now()){await activeTx.rollback();activeTx=null;return res.status(409).json({error:'Önizleme süresi doldu veya daha önce kullanıldı. Sayımları yenileyip tekrar onaylayın.'});}
    const approvedCounts=JSON.parse(String(confirmation.counts_json));
    const fresh=await counts(activeTx);if(JSON.stringify(fresh)!==JSON.stringify(approvedCounts)){await activeTx.execute({sql:'UPDATE demo_purge_previews SET used_at=CURRENT_TIMESTAMP WHERE token_hash=? AND used_at IS NULL',args:[tokenHash]});await activeTx.commit();activeTx=null;return res.status(409).json({error:'Kayıt sayıları değişti. Yeni önizleme alın.'});}
    const consumed=await activeTx.execute({sql:'UPDATE demo_purge_previews SET used_at=CURRENT_TIMESTAMP WHERE token_hash=? AND used_at IS NULL',args:[tokenHash]});if(Number(consumed.rowsAffected)!==1)throw new Error('Confirmation token replayed');
    const beforeReal=await realFingerprint(activeTx);
    // Parent deletes can cascade, so retain any DEMO parent that owns REAL descendants.
    const statements:any[]=[];
    for(const table of purgeOrder)statements.push({sql:`DELETE FROM ${table} WHERE data_status='DEMO'${purgeGuard(table)}`,args:[]});
    statements.push({sql:'INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,metadata_json) VALUES (?,?,?,?,?,?)',args:[randomUUID(),user.id,'demo_data',null,'PURGE_DEMO',JSON.stringify({counts:fresh})]});
    await activeTx.batch(statements);
    const afterReal=await realFingerprint(activeTx);
    if(JSON.stringify(beforeReal)!==JSON.stringify(afterReal))throw new Error('REAL record invariant failed; transaction rolled back');
    await activeTx.commit();activeTx=null;
    return res.status(200).json({message:'DEMO kayıtları temizlendi.',deletedCounts:fresh,realRecordsUnchanged:true});
  } catch(error:any) {
    if(activeTx){try{await activeTx.rollback()}catch{}activeTx=null;}
    console.error('[DEMO_ADMIN_DB] DEMO administration request failed', {code:error?.code, message:error?.message});
    const message=String(error?.message||'');
    if(/no such table: demo_environment_settings/i.test(message))return res.status(503).json({error:'Bu veritabanında 004_demo_environment migration’ı eksik. demo-preview veritabanında migration’ları sırasıyla uygulayın.'});
    if(/no such table: demo_purge_previews/i.test(message))return res.status(503).json({error:'Bu veritabanında 005_demo_purge_previews migration’ı eksik. demo-preview veritabanında migration’ları sırasıyla uygulayın.'});
    if(/no such column: .*is_active/i.test(message))return res.status(503).json({error:'Bu veritabanında 003_management_and_scheduling migration’ı eksik.'});
    if(/foreign key constraint failed/i.test(message))return res.status(409).json({error:'DEMO kayıtlarına bağlı DEMO dışı kayıt bulundu. Korunan kayıt nedeniyle işlem geri alındı.'});
    return res.status(500).json({error:'DEMO işlemi veritabanı hatası nedeniyle tamamlanamadı; temizleme transactionı geri alındı. Sunucu kaydındaki [DEMO_ADMIN_DB] satırını inceleyin.'});
  }
}

import { randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { getManagementUser, writeAudit } from '../lib/adminSecurity';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';

export default async function handler(req: any, res: any) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: 'Oturum gerekli.' });
  if (user.role !== 'ADMIN') return res.status(403).json({ error: 'Katalog yönetimi yalnızca ADMIN yetkisindedir.' });
  try {
    if (req.method === 'GET') {
      const { includeInactive = '' } = req.query || {};
      const visibility=await demoVisibilityClause('a');
      const result = await db.execute({ sql: `SELECT a.*,c.name AS core_name FROM activities a LEFT JOIN cores c ON c.id=a.core_id WHERE ${visibility} ${includeInactive === 'true' ? '' : 'AND a.active=1'} ORDER BY a.day_number,a.name` });
      const steps = await db.execute({ sql: `SELECT st.* FROM activity_steps st JOIN activities a ON a.id=st.activity_id WHERE ${visibility} ORDER BY st.activity_id,st.step_order` });
      return res.status(200).json({ activities: result.rows, steps: steps.rows });
    }
    if (!['POST','PUT','PATCH'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
    const b=req.body||{};
    const required=['code','coreId','name','description','objective','level','location','initialCuriosity','safetyNotes','natureEthics'];
    if (req.method==='POST' && required.some(k=>!String(b[k]||'').trim())) return res.status(400).json({ error: 'Zorunlu katalog alanları eksik.' });
    if (b.level && !['5-6','7-8'].includes(b.level)) return res.status(400).json({ error: 'Seviye 5-6 veya 7-8 olmalıdır.' });
    const id=b.id||randomUUID();
    if (req.method==='POST') {
      const duration=Number(b.durationMinutes), day=Number(b.dayNumber||1);
      if (!Number.isInteger(duration)||duration<1||duration>1440||!Number.isInteger(day)||day<1||day>5) return res.status(400).json({ error: 'Süre veya gün geçersiz.' });
      await db.execute({ sql: `INSERT INTO activities(id,code,core_id,name,description,objective,level,duration_minutes,location,initial_curiosity,safety_notes,nature_ethics,backpack_items,day_number,active,data_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`, args: [id,b.code.trim(),b.coreId,b.name.trim(),b.description.trim(),b.objective.trim(),b.level,duration,b.location.trim(),b.initialCuriosity.trim(),b.safetyNotes.trim(),b.natureEthics.trim(),JSON.stringify(Array.isArray(b.materials)?b.materials:[]),day,b.dataStatus||'DEMO'] });
      await writeAudit(user.id,'activity',id,'created');
    } else {
      if (!b.id) return res.status(400).json({ error: 'Etkinlik ID zorunludur.' });
      if (b.durationMinutes !== undefined && (!Number.isInteger(Number(b.durationMinutes)) || Number(b.durationMinutes)<1 || Number(b.durationMinutes)>1440)) return res.status(400).json({error:'Süre 1–1440 dakika arasında tam sayı olmalıdır.'});
      if (b.dayNumber !== undefined && (!Number.isInteger(Number(b.dayNumber)) || Number(b.dayNumber)<1 || Number(b.dayNumber)>5)) return res.status(400).json({error:'Program günü 1–5 arasında olmalıdır.'});
      if (b.code !== undefined && !String(b.code).trim()) return res.status(400).json({error:'Etkinlik kodu boş olamaz.'});
      if (b.isActive===false) {
        await db.execute({ sql: `UPDATE activities SET active=0 WHERE id=?`, args: [id] });
      } else {
        const allowed=new Set(['code','core_id','name','description','objective','location','initial_curiosity','safety_notes','nature_ethics','backpack_items','duration_minutes','level','day_number','active']);
        const fields: string[]=[]; const args: unknown[]=[];
        const mapping: Record<string,string>={code:'code',coreId:'core_id',name:'name',description:'description',objective:'objective',location:'location',initialCuriosity:'initial_curiosity',safetyNotes:'safety_notes',natureEthics:'nature_ethics',materials:'backpack_items',durationMinutes:'duration_minutes',level:'level',dayNumber:'day_number',isActive:'active'};
        for(const [input,column] of Object.entries(mapping)) if(b[input]!==undefined&&allowed.has(column)){fields.push(`${column}=?`);args.push(input==='materials'?JSON.stringify(b[input]):input==='isActive'?Number(Boolean(b[input])):input==='durationMinutes'||input==='dayNumber'?Number(b[input]):b[input]);}
        if(fields.length) await db.execute({sql:`UPDATE activities SET ${fields.join(',')} WHERE id=?`,args:[...args,id]});
      }
      if(Array.isArray(b.steps)) {
        await db.execute({sql:`DELETE FROM activity_steps WHERE activity_id=?`,args:[id]});
        for(const [index,step] of b.steps.entries()) await db.execute({sql:`INSERT INTO activity_steps(id,activity_id,step_order,title,description,cycle_stage) VALUES(?,?,?,?,?,?)`,args:[randomUUID(),id,index+1,String(step.title||''),String(step.description||''),String(step.cycleStage||'KESFET')]});
      }
      await writeAudit(user.id,'activity',id,b.isActive===false?'deactivated':'updated');
    }
    return res.status(req.method==='POST'?201:200).json({success:true,id});
  } catch(e:any) {
    if(String(e?.message||'').includes('UNIQUE')) return res.status(409).json({error:'Etkinlik kodu kullanımda.'});
    return res.status(500).json({error:'Etkinlik işlemi tamamlanamadı.'});
  }
}

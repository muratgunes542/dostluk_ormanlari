import { randomBytes } from 'crypto';
import { db } from '../../src/lib/db';
import { getManagementUser } from '../lib/adminSecurity';
import { sanitizeFreeText } from '../../src/services/exportService';

const sources:Record<string,string>={
 questions:`SELECT pm.participant_code,pg.school_id,c.code AS core_code,a.code AS activity_code,q.day_number,q.question_text,q.status,q.teacher_score,q.data_status FROM questions q JOIN students st ON st.id=q.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN cores c ON c.id=q.core_id LEFT JOIN activities a ON a.id=q.activity_id WHERE q.data_status='REAL'`,
 observations:`SELECT pm.participant_code,pg.school_id,c.code AS core_code,a.code AS activity_code,o.observation_text,o.observed_at,o.data_status FROM observations o JOIN students st ON st.id=o.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN cores c ON c.id=o.core_id LEFT JOIN activities a ON a.id=o.activity_id WHERE o.data_status='REAL'`,
 measurements:`SELECT pm.participant_code,pg.school_id,c.code AS core_code,a.code AS activity_code,m.variable_name,m.value,m.unit,m.method,m.measured_at,m.data_status FROM measurements m JOIN observations o ON o.id=m.observation_id JOIN students st ON st.id=o.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN cores c ON c.id=o.core_id LEFT JOIN activities a ON a.id=o.activity_id WHERE m.data_status='REAL'`,
 reflections:`SELECT pm.participant_code,pg.school_id,a.code AS activity_code,r.learned,r.uncertain,r.new_question,r.created_at,r.data_status FROM reflections r JOIN students st ON st.id=r.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN activities a ON a.id=r.activity_id WHERE r.data_status='REAL'`,
 instructor_observations:`SELECT pm.participant_code,pg.school_id,a.code AS activity_code,io.day_number,io.participation_score,io.observation_notes,io.pedagogical_flags,io.data_status FROM instructor_observations io JOIN students st ON st.id=io.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN activities a ON a.id=io.activity_id WHERE io.data_status='REAL'`,
 rubrics:`SELECT pm.participant_code,pg.school_id,a.code AS activity_code,d.code AS dimension_code,r.score,r.feedback,r.created_at,r.data_status FROM rubric_scores r JOIN students st ON st.id=r.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN activities a ON a.id=r.activity_id LEFT JOIN learning_dimensions d ON d.id=r.dimension_id WHERE r.data_status='REAL'`,
 activity_plans:`SELECT p.school_id,a.code AS activity_code,p.starts_at,p.ends_at,p.status,p.participant_group,p.completion_notes,p.data_status FROM activity_plans p JOIN activities a ON a.id=p.activity_id WHERE p.data_status='REAL'`,
 map_points:`SELECT mp.school_id,c.code AS core_code,mp.layer_type,mp.data_status FROM map_points mp LEFT JOIN cores c ON c.id=mp.core_id WHERE mp.data_status='REAL'`
};
function csvCell(value:unknown):string{let v=value==null?'':String(value);if(/^[\s]*[=+@\-\t\r]/.test(v))v="'"+v;return `"${v.replace(/"/g,'""')}"`;}
export default async function handler(req:any,res:any){
 const user=await getManagementUser(req);if(!user)return res.status(401).json({error:'Oturum gerekli.'});if(user.role!=='ADMIN')return res.status(403).json({error:'Dışa aktarma yalnızca ADMIN yetkisindedir.'});if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{
  const dataset=String(req.query?.dataset||'');const format=String(req.query?.format||'json');if(!sources[dataset])return res.status(400).json({error:'Geçersiz veri seti.'});if(!['json','csv','excel'].includes(format))return res.status(400).json({error:'Format json, csv veya excel olmalıdır.'});
  const rows=(await db.execute(sources[dataset])).rows as Record<string,unknown>[];
  const schools=(await db.execute(`SELECT id FROM schools ORDER BY id`)).rows;const schoolMap=new Map(schools.map((s,i)=>[String(s.id),`S${String(i+1).padStart(2,'0')}`]));
  for(const row of rows){const schoolId=row.school_id;delete row.school_id;if(schoolId)row.school_code=schoolMap.get(String(schoolId))||'S00';if(row.participant_code==null){delete row.participant_code;}}
  // Fill missing participant codes with newly persisted random aliases; internal student IDs never leave this handler.
  const sourceQuery=sources[dataset];if(sourceQuery.includes('participant_code')){
    const studentIds=(await db.execute({sql:`SELECT DISTINCT st.id FROM students st JOIN project_groups pg ON pg.id=st.group_id WHERE st.data_status='REAL'`})).rows;
    for(const item of studentIds){const studentId=String(item.id);const found=await db.execute({sql:`SELECT participant_code FROM student_participant_map WHERE student_id=?`,args:[studentId]});if(!found.rows.length)await db.execute({sql:`INSERT OR IGNORE INTO student_participant_map(student_id,participant_code) VALUES(?,?)`,args:[studentId,`P-${randomBytes(4).toString('hex').slice(0,5).toUpperCase()}`]});}
    // The SQL datasets return only aliases, so requery rows after aliases have been provisioned.
    const refreshed=(await db.execute(sources[dataset])).rows as Record<string,unknown>[];
    rows.splice(0,rows.length,...refreshed.map(row=>{const schoolId=row.school_id;delete row.school_id;if(schoolId)row.school_code=schoolMap.get(String(schoolId))||'S00';return row;}));
  }
  for(const row of rows)for(const [key,value] of Object.entries(row))if(typeof value==='string'&&/(text|notes|learned|uncertain|question|details|feedback|flags|group)/i.test(key))row[key]=sanitizeFreeText(value);
  if(format==='json')return res.status(200).json({dataset,recordCount:rows.length,dataStatus:'REAL',records:rows});
  const columns=Array.from(new Set(rows.flatMap(row=>Object.keys(row))));const csv=[columns.map(csvCell).join(','),...rows.map(row=>columns.map(column=>csvCell(row[column])).join(','))].join('\r\n');return res.status(200).json({dataset,recordCount:rows.length,format,content:format==='excel'?`\uFEFF${csv}`:csv});
 }catch{return res.status(500).json({error:'Anonim dışa aktarma başarısız oldu.'});}
}

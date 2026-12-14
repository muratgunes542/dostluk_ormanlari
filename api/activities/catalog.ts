import { db } from '../../src/lib/db';
import { getManagementUser } from '../lib/adminSecurity';
import { demoVisibilityClause } from '../../src/server/demoEnvironment';

export default async function handler(req:any,res:any){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});const user=await getManagementUser(req);if(!user)return res.status(401).json({error:'Oturum gerekli.'});
 const onlyDemo=user.role==='DEMO_VIEWER';const visibility=await demoVisibilityClause('a');const [result,steps]=await Promise.all([db.execute({sql:`SELECT a.id,a.code,a.core_id,c.name AS core_name,a.name,a.description,a.objective,a.duration_minutes,a.level,a.location,a.initial_curiosity,a.safety_notes,a.nature_ethics,a.backpack_items,a.day_number,a.data_status FROM activities a LEFT JOIN cores c ON c.id=a.core_id WHERE a.active=1 AND ${visibility} ${onlyDemo?"AND a.data_status='DEMO'":''} ORDER BY a.day_number,a.name`}),db.execute(`SELECT st.id,st.activity_id,st.step_order,st.title,st.description,st.cycle_stage FROM activity_steps st JOIN activities a ON a.id=st.activity_id WHERE ${visibility} ORDER BY st.activity_id,st.step_order`)]);const stepsByActivity=new Map<string,any[]>();for(const step of steps.rows){const list=stepsByActivity.get(String(step.activity_id))||[];list.push(step);stepsByActivity.set(String(step.activity_id),list);}return res.status(200).json({activities:result.rows.map(a=>({...a,steps:stepsByActivity.get(String(a.id))||[]}))});
}

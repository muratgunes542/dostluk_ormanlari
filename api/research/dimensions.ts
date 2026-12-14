import {db} from '../../src/lib/db';
import {getManagementUser} from '../lib/adminSecurity';
export default async function handler(req:any,res:any){if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});const user=await getManagementUser(req);if(!user)return res.status(401).json({error:'Oturum gerekli.'});const result=await db.execute(`SELECT id,code,name,description FROM learning_dimensions ORDER BY code`);return res.status(200).json({dimensions:result.rows});}

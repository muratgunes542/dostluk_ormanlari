import { db } from '../lib/db';
import { runMigrations } from './migrate';
import { seedDatabaseUsers } from './seedUsers';

async function main(){
 delete process.env.ADMIN_PASSWORD;
 await runMigrations();
 let rejected=false;
 try{await seedDatabaseUsers();}catch(error){rejected=String(error).includes('ADMIN_PASSWORD');}
 if(!rejected)throw new Error('Seed must refuse to create an administrator without explicit ADMIN_PASSWORD.');
 const admins=await db.execute(`SELECT COUNT(*) AS count FROM users WHERE role='ADMIN'`);
 if(Number(admins.rows[0].count)!==0)throw new Error('Seed created an administrator despite missing ADMIN_PASSWORD.');
 console.log('PASS demo seeding refuses to create an ADMIN with a public fallback password.');
 await db.close();
}
main().catch(error=>{console.error('Seed password safety test failed:',error);process.exitCode=1;});

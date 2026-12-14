import { seedDemoData } from './seedDemoData';
seedDemoData().then(result=>console.log('DEMO seed completed:',result)).catch(error=>{console.error(error.message);process.exitCode=1});

import fs from 'fs';
import path from 'path';
import {spawnSync} from 'child_process';

const root=process.cwd();const scratch=fs.mkdtempSync(path.join(root,'.test-output-'));
const absolute=path.resolve(scratch);if(!absolute.startsWith(path.resolve(root)+path.sep))throw new Error('Refusing to remove test output outside project');
const tests=['testApi','testLoginApi','testLegacySchemaLogin','testSeedAdminRequiresPassword','testExportSecurity','testPhase91Api','testPhase93DataStatus','testPhase94Session','testPhase95Idempotency','testPhase97RubricSecurity','testPhase98IntegratedSecurity','testPhase8SecurityCompletion','testDb','testMigrationBackfill','testPhase101Management','testDemoCleanup','testDemoSeed','testDemoVisibility'];
const runner=path.join(root,'node_modules','tsx','dist','cli.mjs');let failed=0;
for(const [index,test] of tests.entries()){
  console.log(`\n=== ${test} ===`);
  const env={...process.env,NODE_ENV:'test',ADMIN_PASSWORD:'Admin123+',TEMP:scratch,TMP:scratch,TURSO_DATABASE_URL:`file:${path.join(scratch,`suite-${index}.db`)}`};
  const result=spawnSync(process.execPath,[runner,path.join('src','server',`${test}.ts`)],{cwd:root,env,stdio:'inherit'});
  if(result.error||result.status!==0){failed++;console.error(`FAILED: ${test} (exit ${result.status})`);}
}
fs.rmSync(absolute,{recursive:true,force:true});
if(failed){console.error(`${failed} security test(s) failed.`);process.exitCode=1;}else console.log(`\nAll ${tests.length} isolated security and migration tests passed.`);

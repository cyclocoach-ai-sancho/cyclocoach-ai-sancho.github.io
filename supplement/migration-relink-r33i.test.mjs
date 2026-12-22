import test from 'node:test';import assert from 'node:assert/strict';
import {relinkMigrationCopy} from './migration-relink-r33i.mjs';
import {MIGRATION_SCHEMA} from './migration-v6-r33e.mjs';
import {SNAPSHOT_SCHEMA} from '../origin-backup/snapshot-v6.mjs';
import {STAGING} from '../origin-backup/inventory-v6.mjs';
const p={schema:MIGRATION_SCHEMA,format:SNAPSHOT_SCHEMA,volumeCount:1,closingFingerprint:'a'.repeat(64),rows:2,databases:1,snapshotBytes:1000,originalExportReceiptVerified:false};
const files=[new Blob(['x']),new Blob(['y'])];
const opts={explicit:true,atRest:true,idleConfirmed:true,newPhoneDeclared:true,sourceBackupPreserved:true},locks={request:async(n,o,f)=>f({name:n})};
test('explicit future phone and preserved original required before any inventory',async()=>{
 for(const patch of [{newPhoneDeclared:false},{sourceBackupPreserved:false},{idleConfirmed:false},{explicit:false},{atRest:false},{signal:AbortSignal.abort()}]){
  let touched=false;await assert.rejects(relinkMigrationCopy(files,'x',p,{...opts,...patch,idb:{databases:()=>{touched=true}}}));assert.equal(touched,false);
 }
});
test('refuse missing or invalid receipt and incomplete selection before inventory',async()=>{
 let touched=false;const idb={databases:()=>{touched=true}};
 for(const x of [null,{...p,extra:true},{...p,closingFingerprint:'invalid'}])await assert.rejects(relinkMigrationCopy(files,'x',x,{...opts,idb,locks}));
 await assert.rejects(relinkMigrationCopy(files.slice(0,1),'x',p,{...opts,idb,locks}));assert.equal(touched,false);
});
test('no staging, real DB, other key, extra DB or wrong version refuse before any open',async()=>{
 for(const [dbs,keys] of [[[],0],[[{name:'CycloCoach',version:1}],0],[[{name:STAGING,version:1}],1],[[{name:STAGING,version:1},{name:'unknown',version:1}],0],[[{name:STAGING,version:2}],0]]){
  let opens=0;const idb={databases:async()=>dbs,open:()=>{opens++;throw Error('unexpected')}};
  await assert.rejects(relinkMigrationCopy(files,'x',p,{...opts,idb,local:{length:keys},locks}),/CIBLE-AVEC-DONNEES/);assert.equal(opens,0);
 }
});
test('occupied lock refuses without consulting storage',async()=>{
 let touched=false;await assert.rejects(relinkMigrationCopy(files,'x',p,{...opts,idb:{databases:()=>{touched=true}},locks:{request:async(n,o,f)=>f(null)}}),/MIGRATION-OCCUPEE/);assert.equal(touched,false);
});

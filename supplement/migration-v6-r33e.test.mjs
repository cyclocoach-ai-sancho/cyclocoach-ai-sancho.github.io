import test from 'node:test';import assert from 'node:assert/strict';
import {MIGRATION_SCHEMA,validateMigrationReceipt,makeMigrationReceipt,verifyMigrationTarget,restoreMigrationCopy,rereadMigrationCopy} from './migration-v6-r33e.mjs';
const p={schema:MIGRATION_SCHEMA,format:'CCAI-origin-snapshot-v6',volumeCount:2,closingFingerprint:'a'.repeat(64),rows:3,databases:1,snapshotBytes:80,originalExportReceiptVerified:false};
const source={explicit:true,atRest:true,idleConfirmed:true};
const target={...source,newPhoneDeclared:true,sourceBackupPreserved:true};
const files=[new Blob(['x']),new Blob(['y'])];
test('receipt portable minimal V6, strict immutable shape',()=>{
 assert.deepEqual(validateMigrationReceipt(p),p);assert.equal(Object.isFrozen(validateMigrationReceipt(p)),true);
 for(const patch of [{password:'secret'},{format:'CCAI-origin-snapshot-v5'},{schema:'CCFT'},{rows:-1},{volumeCount:0},{closingFingerprint:'bad'},{snapshotBytes:0},{databases:999},{originalExportReceiptVerified:1}])assert.throws(()=>validateMigrationReceipt({...p,...patch}),/RECU-MIGRATION/);
});
test('source requires explicit action at rest, no archive read before consent',async()=>{
 for(const k of Object.keys(source))await assert.rejects(makeMigrationReceipt(files,'fixture',{...source,[k]:false}),/CONFIRMATION/);
 await assert.rejects(makeMigrationReceipt(files,'fixture',{...source,signal:AbortSignal.abort()}),/CONFIRMATION/);
});
test('target and restore refuse without future-phone declaration and original preservation',async()=>{
 for(const k of ['newPhoneDeclared','sourceBackupPreserved']){
  await assert.rejects(verifyMigrationTarget(files,'fixture',p,{...target,[k]:false}),/NOUVEAU-TELEPHONE/);
  await assert.rejects(restoreMigrationCopy(files,'fixture',p,{...target,[k]:false,isolatedCopyConfirmed:true}),/NOUVEAU-TELEPHONE/);
 }
 await assert.rejects(restoreMigrationCopy(files,'fixture',p,target),/CONFIRMATION-COPIE/);
});
test('nonempty target rejected before archive read; no base opened or erased',async()=>{
 let touched=false;const idb={databases:async()=>[{name:'CycloCoach',version:1}],open(){touched=true;throw Error('must not open')}},local={length:0};
 await assert.rejects(verifyMigrationTarget(files,'fixture',p,{...target,idb,local}),/CIBLE-NON-VIDE/);
 assert.equal(touched,false);
});
test('review does not open a nonexistent candidate and requires restart not inferred',async()=>{
 await assert.rejects(rereadMigrationCopy(files,'fixture',p,'bad',target),/CANDIDAT-INCONNU/);
 await assert.rejects(rereadMigrationCopy(files,'fixture',p,'10000000-0000-4000-8000-000000000001',{...target,locks:{request:(_n,_o,f)=>f({})},idb:{databases:async()=>[],open(){throw Error('must not open')}},local:{length:0}}),/CIBLE-AVEC-DONNEES/);
});

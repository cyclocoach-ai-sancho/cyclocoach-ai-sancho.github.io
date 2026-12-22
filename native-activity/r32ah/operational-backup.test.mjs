import test from 'node:test';import assert from 'node:assert/strict';
import {createPartitionedOperationalBackup,FIELD_SEPARATE_CONFIRMATION} from './operational-backup.mjs';
import {FIELD_PREFIX} from '../r32af/field-namespace.mjs';
import {FIELD_COPY_DB} from '../r32ag/field-inventory.mjs';
import {LOCAL_KEYS} from '../../origin-backup/inventory-v6.mjs';
import {FIELD_PATH} from '../r32af/field-scope.mjs';
test('partitioned ordinary backup remains unavailable on public origin',()=>assert.throws(()=>createPartitionedOperationalBackup({explicit:true}),/LOCAL-UNIQUEMENT/));
test('review opens no database, no settings values; disclosure, one-use and stale review',async()=>{
 const saved=new Map(['location','isSecureContext','window'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.defineProperty(globalThis,'location',{configurable:true,value:{hostname:'localhost',pathname:FIELD_PATH,search:''}});Object.defineProperty(globalThis,'isSecureContext',{configurable:true,value:true});
 const w={};w.top=w.self=w;Object.defineProperty(globalThis,'window',{configurable:true,value:w});
 try{
  const log=[],physical=[{name:'CycloCoach',version:1},{name:FIELD_PREFIX+'journal',version:1},{name:FIELD_COPY_DB,version:1}],keys=[LOCAL_KEYS[0]];
  const idb={databases:async()=>physical.map(d=>({...d})),open:n=>{log.push(n);throw Error('UNEXPECTED-OPEN')},cmp:()=>0};
  const storage={get length(){return keys.length},key:i=>keys[i],getItem:k=>{log.push(k);throw Error('UNEXPECTED-VALUE')}},locks={request:async(n,o,cb)=>cb({name:n})};
  const bank=createPartitionedOperationalBackup({explicit:true,idb,storage,locks}),o={explicit:true,atRest:true,idleConfirmed:true},pass='fabricated test secret only';
  const review=await bank.review(o);assert.equal(review.status,'REVIEW-READY');assert.equal(review.fieldDatabaseCount,2);assert.equal(review.fieldBackupSeparateRequired,true);assert.equal(review.fieldBackupCurrentVerified,false);assert.equal(review.fieldDataIncluded,false);assert.equal(review.operationalExportAuthorized,false);
  await assert.rejects(bank.exportOrdinary(review,pass,pass,o).next(),/CONFIRMATION-SAUVEGARDE-TERRAIN-SEPAREE/);
  const a={...o,fieldConfirmation:FIELD_SEPARATE_CONFIRMATION};await assert.rejects(bank.exportOrdinary({...review},pass,pass,a).next(),/REVUE-ABSENTE/);
  physical.push({name:FIELD_PREFIX+'parcours',version:1});await assert.rejects(bank.exportOrdinary(review,pass,pass,a).next(),/REVUE-INVENTAIRE-MODIFIEE/);
  physical.pop();await assert.rejects(bank.exportOrdinary(review,pass,pass,a).next(),/CONSOMMEE/);
  physical.push({name:'ccai-unknown-user-data',version:1});const blocked=await bank.review(o);assert.equal(blocked.status,'REVIEW-BLOCKED');assert.equal(blocked.unknownOperationalDatabases,1);await assert.rejects(bank.exportOrdinary(blocked,pass,pass,a).next(),/REVUE-ABSENTE/);
  physical.pop();physical.push({name:FIELD_PREFIX+'unrecognized',version:1});await assert.rejects(bank.review(o),/NOM-INCONNU/);physical.pop();
  const r=await bank.review(o);keys.push('cyclocoach-unrecognized');await assert.rejects(bank.exportOrdinary(r,pass,pass,a).next(),/REVUE-INVENTAIRE-MODIFIEE/);
  assert.deepEqual(log,[]);
 }finally{for(const[k,d]of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}}
});

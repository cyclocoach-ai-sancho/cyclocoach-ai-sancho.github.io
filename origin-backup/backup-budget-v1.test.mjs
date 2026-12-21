import test from 'node:test';import assert from 'node:assert/strict';
import {DATABASES,LOCAL_KEYS} from './inventory-v3.mjs';
import {backupDataClass,summarizeBackupFrames,assessRestoreBudget,inspectRestoreBudget,restoreBudgetMessage,LARGE_WARNING_BYTES,SPACE_RESERVE_BYTES} from './backup-budget-v1.mjs';
const M=1024**2;
test('inventory remains loss-refusing: only three map payload stores are candidates, not omitted',()=>{
 const frames=DATABASES.flatMap(d=>d.stores.map(store=>({database:d.name,store,bytes:M})));
 const r=summarizeBackupFrames(frames,LOCAL_KEYS);
 assert.equal(r.mapCandidateRows,3);assert.equal(r.keepRows,frames.length-3);assert.equal(r.keepBytes+r.mapCandidateBytes,frames.length*M);assert.equal(r.localKeys,LOCAL_KEYS.length);assert.equal(r.omissionAuthorized,false);
 for(const d of DATABASES.filter(d=>d.name.includes('memory')||d.name.includes('journeys')||d.name==='CycloCoach'))for(const s of d.stores)assert.equal(backupDataClass(d.name,s),'keep');
 assert.equal(backupDataClass('cyclocoach-map-catalog-v4-v1','revisions'),'keep');
 assert.equal(backupDataClass('cyclocoach-map-catalog-v4-v1','metadata'),'keep');
});
test('unknowns kept, invalid input refused',()=>{
 const r=summarizeBackupFrames([{database:'unknown',store:'payloads',bytes:3}]);assert.equal(r.unclassifiedBytes,3);assert.equal(r.omissionAuthorized,false);
 assert.throws(()=>summarizeBackupFrames([{bytes:-1}]));assert.throws(()=>summarizeBackupFrames([],['unknown']));
});
test('warning early and no cap at any studied size',()=>{
 for(const b of [119.8,239.6,479.2].map(n=>Math.round(n*M))){const r=assessRestoreBudget({encryptedBytes:b,usage:200*M,quota:10*1024*M,persisted:false});assert.equal(r.volumeWarning,true);assert.equal(r.limitEnforced,false);assert.equal(r.spaceWarning,false);assert.equal(r.additionalEstimateBytes,2*b+SPACE_RESERVE_BYTES)}
 assert.equal(assessRestoreBudget({encryptedBytes:LARGE_WARNING_BYTES-1}).volumeWarning,false);
 assert.equal(assessRestoreBudget({encryptedBytes:LARGE_WARNING_BYTES}).volumeWarning,true);
});
test('quota warning only if estimated remaining less than advisory need',()=>{
 const encryptedBytes=100*M,need=2*encryptedBytes+SPACE_RESERVE_BYTES;
 assert.equal(assessRestoreBudget({encryptedBytes,usage:M,quota:M+need}).spaceWarning,false);
 assert.equal(assessRestoreBudget({encryptedBytes,usage:M,quota:M+need-1}).spaceWarning,true);
 assert.match(restoreBudgetMessage(assessRestoreBudget({encryptedBytes,usage:M,quota:2*M})),/risque d’échec/);
});
test('unknown and refusal handled without claiming persistence or available bytes',async()=>{
 for(const s of [{},{estimate:async()=>{throw Error()},persisted:async()=>{throw Error()}},{estimate:async()=>({usage:2,quota:1})}]){
 const r=await inspectRestoreBudget(12,s);assert.equal(r.quotaUnknown,true);assert.equal(r.availableEstimateBytes,null);assert.equal(r.persisted,null);assert.match(restoreBudgetMessage(r),/inconnu/)}
 const r=await inspectRestoreBudget(M,{estimate:async()=>({usage:1,quota:9}),persisted:async()=>true});assert.equal(r.persisted,true);assert.equal(r.spaceWarning,true);
 assert.throws(()=>assessRestoreBudget({encryptedBytes:NaN}));assert.throws(()=>assessRestoreBudget({encryptedBytes:Number.MAX_SAFE_INTEGER}));
});

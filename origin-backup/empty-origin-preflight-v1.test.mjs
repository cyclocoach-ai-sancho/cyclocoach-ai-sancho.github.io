import test from 'node:test';import assert from 'node:assert/strict';
import {inspectEmptyRecoveryTarget,prepareEmptyOriginRestore,recoverySnapshotDigest} from './empty-origin-preflight-v1.mjs';
function fake(dbs=[],keys=[]){return {idb:{databases:async()=>dbs,open(){throw Error('must not open')}},local:{length:keys.length,key:i=>keys[i],getItem(){throw Error('must not read value')}}}}
test('empty-target preflight checks all 31 declared names and keys without inspecting values',async()=>{
 assert.equal((await inspectEmptyRecoveryTarget({explicit:true,...fake([{name:'other-app',version:1}],['unrelated'])})).empty,true);
 for(const args of [fake([{name:'CycloCoach',version:1}]),fake([{name:'cyclocoach-unknown',version:1}]),fake([],['cyclocoach-known-ble-v1']),fake([],['CCAI-unknown'])]){
  const target=await inspectEmptyRecoveryTarget({explicit:true,...args});assert.equal(target.empty,false);assert.equal(target.operationalRestoreAuthorized,false);
  await assert.rejects(prepareEmptyOriginRestore([], 'fixture phrase only',{explicit:true,...args}),/CIBLE-NON-VIDE/);
 }
 await assert.rejects(inspectEmptyRecoveryTarget(fake()),/CONSENTEMENT/);
});
test('comparison digest binds exact plaintext bytes and length',async()=>{
 const a=new Blob(['fixture']),b=new Blob(['fixture']),c=new Blob(['fixture!']);
 assert.equal(await recoverySnapshotDigest(a),await recoverySnapshotDigest(b));assert.notEqual(await recoverySnapshotDigest(a),await recoverySnapshotDigest(c));
});

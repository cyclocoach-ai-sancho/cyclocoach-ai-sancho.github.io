import test from 'node:test';import assert from 'node:assert/strict';
import {inspectSecondProfileTarget as inspect} from './second-profile-preflight-r33d.mjs';
const consent={explicit:true,atRest:true,separateProfileDeclared:true,idleConfirmed:true};
const objects=(dbs=[],keys=0)=>({idb:{databases:async()=>dbs,open(){throw Error('must not open')},deleteDatabase(){throw Error('must not delete')}},local:{length:keys,key(){throw Error('must not inspect key')},getItem(){throw Error('must not read')},clear(){throw Error('must not clear')}}});
test('strict empty target is observed, separate profile only declared, never authorized',async()=>{
 const p=await inspect({...consent,...objects()});assert.equal(p.status,'EMPTY-TARGET-OBSERVED');
 assert.equal(p.empty,true);for(const k of ['separateProfileIndependentlyProven','persistentProfileProven','targetIsolationAuthorized','liveRestoreAuthorized','liveRestorePerformed','activationAuthorized','navigationAuthorized'])assert.equal(p[k],false,k);
});
test('any database, staging, unknown database or local key prevents empty verdict',async()=>{
 for(const n of ['CycloCoach','cyclocoach-r32ac-restore-isolated-v6','unrelated','ccai-test'])assert.equal((await inspect({...consent,...objects([{name:n,version:1}])})).empty,false);
 assert.equal((await inspect({...consent,...objects([],1)})).empty,false);
});
test('explicit consent and at-rest confirmed separate profile required',async()=>{
 for(const k of Object.keys(consent))await assert.rejects(inspect({...consent,[k]:false,...objects()}),/CONFIRMATION/);
 await assert.rejects(inspect({...consent,...objects(),signal:AbortSignal.abort()}),/CONFIRMATION/);
});
test('missing or unstable inventory, malformed records fail closed',async()=>{
 await assert.rejects(inspect({...consent,...objects(),idb:{}}),/INDISPONIBLE/);
 await assert.rejects(inspect({...consent,...objects([{name:'x',version:0}])}),/INVENTAIRE/);
 let i=0;await assert.rejects(inspect({...consent,...objects(),idb:{databases:async()=>i++?[{name:'new',version:1}]:[]}}),/MODIFIE/);
});

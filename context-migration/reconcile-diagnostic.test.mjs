import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnoseReview,diagnoseLocal} from './reconcile-diagnostic.mjs';
import {fixture} from './fixture.mjs';
import {fixture as historicalFixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
const now=Date.parse('2026-12-18T18:00:00Z');
async function catalog(){return (await readBackup(await historicalFixture())).collection.catalog}
test('R22H2 differentiates valid data from old interval and future interval faults',async()=>{
 const c=await catalog();assert.equal(diagnoseReview(c,fixture(),now).status,'VERIFIED');
 const a=c.manifest.activities[0],k=JSON.parse(a.reviewKey);k[1]=500;a.reviewKey=JSON.stringify(k);assert.equal(diagnoseReview(c,fixture(),now).status,'CAL-INTERVALLE-COURT');k[1]=86400001;a.reviewKey=JSON.stringify(k);assert.equal(diagnoseReview(c,fixture(),now).status,'CAL-INTERVALLE-LONG');
 k[1]=1000;k[0]=Math.floor((now-631065600000)/1000)+60;a.reviewKey=JSON.stringify(k);assert.equal(diagnoseReview(c,fixture(),now).status,'CAL-SEANCE-FUTURE');
});
test('R22H2 differentiates archives and private context without raw errors',async()=>{
 for(const [msg,expected] of [['ABSENT','ARCHIVE-ABSENTE'],['STAGE-PREUVE','ARCHIVE-PREUVE'],['private sensitive value','ARCHIVE-VALIDATEUR']]){
 const r=await diagnoseLocal({readCatalogue:async()=>{throw Error(msg)},readContext:async()=>assert.fail()});assert.deepEqual(r,{status:expected})}
 const c=await catalog();assert.deepEqual(await diagnoseLocal({readCatalogue:async()=>c,readContext:async()=>{throw Error('private value')}}),{status:'CONTEXTE-INTEGRITE'});
});
test('R22H2 future observed wellbeing is identified, not ignored',async()=>{
 const c=await catalog(),p=fixture();p.wellbeing.value.records[0].observedAt=now+1000;assert.equal(diagnoseReview(c,p,now).status,'SENS-HORLOGE')
});

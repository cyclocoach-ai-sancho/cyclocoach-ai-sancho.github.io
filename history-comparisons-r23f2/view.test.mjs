import test from 'node:test';
import assert from 'node:assert/strict';
import {projectHistory,selection} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../migration/legacy/banc-r9j-collection/reader.mjs';
import {createHistory,observe,finish} from '../migration/legacy/banc-r8k-audit/cohorts.mjs';
import {createPairs,observePairs,finishPairs} from '../migration/legacy/banc-r8j-comparaisons/pairs.mjs';
import {selectGate,qualify} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
function sample(n){
 const h=createHistory(),p=createPairs();
 for(let i=0;i<n;i++){
  const m=readFIT(qualifiedFixture({elapsed:200,start:1165399200+i*86400,edit:v=>({...v,cad:v.i<100?90:95})}));
  const gate=selectGate(m),q=qualify(m,'road',{gate});
  observe(h,m,'road','fixture-'+i,gate,q.ordered,()=>true,r=>observePairs(p,r))
 }
 const a=finish(h),b=finishPairs(p);
 return {schema:'R8O-history-drift-v1',readOnly:true,primaryCountedOnce:true,allFitIntegrityVerified:true,learningEligible:false,gridChangeAuthorized:false,cadenceHistory:a.summary,sports:a.sports,pairHistory:b.summary,pairSports:b.sports}
}
const opts={mode:'strict',slope:'5–6 %',detail:'coarse'};
test('projects real archived synthetic history without altering it',async()=>{
 const {seed,collection}=await readBackup(await fixture()),raw=await inspectCollection(seed,collection.files);
 const before=JSON.stringify(raw),v=projectHistory(raw,raw.primary.road.files);
 assert.equal(JSON.stringify(raw),before);assert.equal(v.optimalCadence,null);assert.equal(v.activationAuthorized,false);assert.equal(v.gridChangeAuthorized,false)
});
test('four independent dates with two cadence bands and repeatable pair',()=>{
 const v=projectHistory(sample(4),4),r=selection(v,opts);assert.equal(r.cohorts.length,2);assert.equal(r.pairs.length,1);assert.equal(r.pairs[0].dates,4);assert.equal(r.pairs[0].speedSensitivity.status,'within-pilot-margin');assert.equal(r.pairs[0].vamSensitivity.status,'within-pilot-margin');assert.equal(selection(v,{...opts,mode:'provisional-interior'}).cohorts.length,0);assert.ok(!JSON.stringify(v).includes('fixture-'))
});
test('two dates suppress numeric cohort and pair display',()=>{
 const v=projectHistory(sample(2),2),r=selection(v,opts);assert.equal(r.cohorts.length,0);assert.equal(r.pairs.length,0);assert.equal(r.cohortCandidates,2);assert.equal(r.pairCandidates,1);assert.ok(v.coarse.cohorts.every(g=>g.speed===null))
});
test('rejects forged availability, missing mode counts and incorrect road count',()=>{
 const a=sample(2);a.sports.coarse[0].speedKmh=8;assert.throws(()=>projectHistory(a,2));const b=sample(4);b.pairHistory.coarse.strict.candidates=0;assert.throws(()=>projectHistory(b,4));assert.throws(()=>projectHistory(sample(4),5))
});
test('diagnostic codes are bounded and identify the violated invariant without private values',()=>{
 assert.throws(()=>projectHistory(undefined,4),{message:'PREUVES'});
 const raw=sample(4);raw.sports.coarse[0].qualifiedSeconds=0;
 assert.throws(()=>projectHistory(raw,4),{message:'COHORTE-QUALIFICATION'});
 assert.throws(()=>projectHistory(sample(4),5),{message:'INVENTAIRE'});
});

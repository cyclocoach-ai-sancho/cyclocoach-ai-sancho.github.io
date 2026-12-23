import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewFixtureField as review,createFieldReviewInventory as inventory} from './field-review-study.mjs';
import {COMPARISON_PILOTS} from './telemetry-comparison.mjs';
const mode='FREE-GPS',interfaceRevision='fixture-1';
function ride(id,field='heart',source='POLAR-FIXTURE'){
 const q=COMPARISON_PILOTS[field],grade=field==='grade',value=grade?3:140,schedule=Array.from({length:100},(_,i)=>(i+1)*1000);
 return {fixtureOnly:true,ride:id,field,source,mode,interfaceRevision,stopped:true,matchingReference:true,referenceSource:q.reference,schedule,
 samples:schedule.map(slot=>({slot,measurementAt:slot,receivedAt:slot+100,consumedAt:slot+200,clockUncertaintyMs:50,value,definition:q.definition,unit:q.unit,segment:'s',zeroConfirmed:false})),
 reference:schedule.map(timestamp=>({timestamp,value,definition:q.definition,unit:q.unit,segment:'s'})),unperturbed:true,reconnected:true,noAccountDependency:true}
}
function run(rides=[ride('a'),ride('b'),ride('c')],options={}){return review({fixtureOnly:true,field:'heart',source:'POLAR-FIXTURE',mode,interfaceRevision,rides,...options})}
test('R35G all catalogue fields listed without real qualification',()=>{const r=inventory();assert.equal(r.length,31);assert.equal(r.filter(x=>x.status==='NO-REAL-EVIDENCE').length,31);assert.ok(r.every(x=>!x.activationAuthorized&&!x.physicalQualified))});
test('R35G all three same-source rides pass only simulated criteria',()=>{const r=run();assert.equal(r.status,'FIXTURE-CRITERIA-MET');assert.equal(r.physicalQualified,false);assert.equal(r.cadenceTarget,null);assert.ok(r.reports.every(x=>x.pass))});
test('R35G no reuse of other sources or interface revisions or modes',()=>{
 for(const bad of [{source:'DURA-FIXTURE'},{interfaceRevision:'fixture-2'},{mode:'FREE-GPX'},{field:'cadence'}]){assert.throws(()=>run([ride('a'),{...ride('b'),...bad},ride('c')]))}
});
test('R35G repeated ride does not count toward three distinct rides',()=>{assert.throws(()=>run([ride('a'),ride('a'),ride('c')]));assert.equal(run([ride('a'),ride('b')]).status,'INSUFFICIENT-RIDES')});
test('R35G slow receipt cannot be compensated by perfect comparison',()=>{const a=ride('a');a.samples[0].consumedAt=a.samples[0].measurementAt+1950;const r=run([a,ride('b'),ride('c')]);assert.equal(r.status,'FIXTURE-CRITERIA-NOT-MET');assert.equal(r.reports[0].comparison,null)});
test('R35G perfect agreement on a subset cannot hide missing comparison data',()=>{const a=ride('a');a.reference=a.reference.slice(0,60);const r=run([a,ride('b'),ride('c')]);assert.equal(r.reports[0].comparison.fixtureWithinPilot,true);assert.equal(r.status,'FIXTURE-CRITERIA-NOT-MET')});
test('R35G comparison uses actual raw value not an independent success report',()=>{const a=ride('a');for(const s of a.samples)s.value=155;const r=run([a,ride('b'),ride('c')]);assert.equal(r.reports[0].comparison.fixtureWithinPilot,false);assert.equal(r.status,'FIXTURE-CRITERIA-NOT-MET')});
test('R35G conflicting numeric duplicate fails despite identical timing envelope',()=>{const a=ride('a');a.samples.push({...a.samples[1],value:145});const r=run([a,ride('b'),ride('c')]);assert.equal(r.reports[0].conflicts,1);assert.equal(r.status,'FIXTURE-CRITERIA-NOT-MET')});
test('R35G missing stop, wrong reference or disturbance cannot be compensated',()=>{for(const bad of [{stopped:false},{matchingReference:false},{referenceSource:'WRONG'},{unperturbed:false},{reconnected:false},{noAccountDependency:false}])assert.equal(run([{...ride('a'),...bad},ride('b'),ride('c')]).status,'FIXTURE-CRITERIA-NOT-MET')});
test('R35G grade never granted by timing and numeric comparison alone',()=>{const g=['a','b','c'].map(x=>ride(x,'grade','DURA-FIXTURE'));const r=run(g,{field:'grade',source:'DURA-FIXTURE'});assert.equal(r.status,'ADDITIONAL-GRADE-EVIDENCE-REQUIRED');assert.equal(r.gradeQualified,false)});
test('R35G unsupported source and actual data flags rejected, remaining pilots explicit',()=>{
 assert.throws(()=>run([],{fixtureOnly:false}));assert.throws(()=>run([],{field:'grade',source:'POLAR-FIXTURE'}));
 assert.equal(run([]).status,'NO-EVIDENCE');assert.equal(run([],{field:'distance',source:'CALC-FIXTURE'}).status,'AGGREGATE-INTERVAL-REVIEW-REQUIRED');assert.equal(run([],{field:'temperature',source:'DURA-FIXTURE'}).status,'NO-COMPARISON-PILOT');
});

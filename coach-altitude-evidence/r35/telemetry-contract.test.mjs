import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELDS,createTelemetryStudy,assessFixtureField} from './telemetry-contract.mjs';
const D='DURA-FIXTURE',G='PHONE-GPS-FIXTURE',P='POLAR-FIXTURE',W='WAHOO-FIXTURE',C='CALC-FIXTURE',R='ROUTE-PROFILE-FIXTURE';
function setup(owners={grade:D,heart:P,speed:G,cadence:W,distance:D,activeTime:C}){
 const s=createTelemetryStudy({mode:'FREE-GPS',fixtureOnly:true});
 s.configure({fieldOwners:owners,atRest:true,explicit:true,at:0});
 for(const source of new Set(Object.values(owners)))s.connect({source,epoch:source+'-1',at:0,explicit:true,atRest:true});
 return s;
}
function frame(field,source,value,options={}){
 return {schema:'CCAI-TELEMETRY-FIXTURE-v1',source,epoch:source+'-1',field,value,unit:FIELDS[field].unit,measurementAt:100,receivedAt:200,clockUncertaintyMs:0,seq:0,zeroConfirmed:false,...options};
}
test('P0 and P1 field contract complete; current grade is separate from preview',()=>{
 assert.deepEqual(Object.keys(FIELDS).filter(f=>FIELDS[f].priority==='P0').sort(),['activeTime','altitude','cadence','grade','heart','speed','totalTime']);
 assert.deepEqual(Object.keys(FIELDS).filter(f=>FIELDS[f].priority==='P1').sort(),['distance','elevationGain','elevationLoss','maxSpeed','meanSpeed']);
 assert(!FIELDS.grade.sources.includes(R));assert(FIELDS.profileGradeAhead.sources.includes(R));
});
test('all four modes remain non-active even with slope data',()=>{
 for(const mode of ['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS']){
  const s=createTelemetryStudy({mode,fixtureOnly:true});s.configure({fieldOwners:{grade:D},atRest:true,explicit:true});
  s.connect({source:D,epoch:'e',at:0,explicit:true,atRest:true});
  s.ingest(frame('grade',D,6,{epoch:'e'}),200);
  const a=s.snapshot(201);assert.equal(a.observations.grade.value,6);assert.equal(a.gradeQualified,false);assert.equal(a.cadenceTarget,null);assert.equal(a.voiceAllowed,false);assert.equal(a.navigationSource,'PHONE-GPS');assert.equal(a.activationAuthorized,false);
 }
});
test('not accepted as a real adapter',()=>assert.throws(()=>createTelemetryStudy({mode:'FREE-GPS'}),/FIXTURE/));
test('owner selection by explicit at-rest action only',()=>{
 let s=createTelemetryStudy({mode:'FREE-GPS',fixtureOnly:true});
 assert.throws(()=>s.configure({fieldOwners:{heart:P},atRest:false,explicit:true}),/AT-REST/);
 assert.throws(()=>s.configure({fieldOwners:{heart:P},atRest:true,explicit:'yes'}),/AT-REST/);
});
test('wrong provider or route preview forbidden for present grade',()=>{
 assert.throws(()=>setup({grade:R}),/INVALID-OWNER/);
 assert.throws(()=>setup({heart:G}),/INVALID-OWNER/);
});
test('unavailable is null; not zero',()=>{let s=setup();let x=s.snapshot(0);assert.equal(x.observations.grade.value,null);assert.equal(x.observations.power.value,null);});
test('freshness 1999 accepted, exact 2000 expired',()=>{
 let s=setup();s.ingest(frame('heart',P,120),200);assert.equal(s.snapshot(2099).observations.heart.value,120);assert.equal(s.snapshot(2100).observations.heart.status,'STALE');
});
test('clock uncertainty added to age',()=>{
 let s=setup();assert.equal(s.ingest(frame('grade',D,5,{clockUncertaintyMs:1900}),200).status,'STALE');
});
test('future and unsupported unit rejected, field local',()=>{
 let s=setup();s.ingest(frame('heart',P,120),200);assert.equal(s.ingest(frame('grade',D,5,{unit:'deg'}),200).status,'INVALID');
 assert.equal(s.ingest(frame('grade',D,5,{measurementAt:300}),200).status,'INVALID');assert.equal(s.snapshot(200).observations.heart.value,120);
});
test('no account fields or payload accepted',()=>{
 let s=setup();assert.throws(()=>s.ingest({...frame('heart',P,120),account:'x'},200),/SCHEMA/);
});
test('metadata result cannot be mistaken for live frame',()=>{
 let s=setup();assert.throws(()=>s.ingest({notifications:2},200),/SCHEMA/);
});
test('duplicate cannot refresh freshness',()=>{
 let s=setup(),r=frame('grade',D,5);s.ingest(r,200);assert.equal(s.ingest(r,2000).status,'DUPLICATE');assert.equal(s.snapshot(2100).observations.grade.value,null);
});
test('different value on same sequence refused without changing other sources',()=>{
 let s=setup();s.ingest(frame('grade',D,5),200);s.ingest(frame('heart',P,120),200);
 assert.equal(s.ingest(frame('grade',D,7),201).status,'CONFLICT');
 assert.equal(s.snapshot(201).observations.grade.value,null);assert.equal(s.snapshot(201).observations.heart.value,120);
});
test('invalid recent sequence clears its field, not other fields',()=>{
 let s=setup();s.ingest(frame('grade',D,5,{seq:1}),200);s.ingest(frame('heart',P,120),200);
 assert.equal(s.ingest(frame('grade',D,6,{seq:0}),201).status,'INVALID');assert.equal(s.snapshot(201).observations.grade.value,null);assert.equal(s.snapshot(201).observations.heart.value,120);
});
test('zero cadence only if confirmed; zero grade does not qualify flat',()=>{
 let s=setup();assert.equal(s.ingest(frame('cadence',W,0),200).status,'INVALID');assert.equal(s.ingest(frame('cadence',W,0,{zeroConfirmed:true}),200).status,'FIXTURE-CANDIDATE');
 s.ingest(frame('grade',D,0,{zeroConfirmed:true}),200);assert.equal(s.snapshot(200).gradeQualified,false);
});
test('no automatic change from Dura to alternate source',()=>{
 let s=setup({heart:D});
 assert.throws(()=>s.connect({source:P,epoch:'p2',at:1,automatic:true}),/CONNECTION/);
 assert.throws(()=>s.ingest(frame('heart',P,120),200),/NOT-FIELD-OWNER/);
});
test('disconnect clears Dura fields only',()=>{
 let s=setup();s.ingest(frame('grade',D,5),200);s.ingest(frame('heart',P,120),200);
 s.disconnect({source:D,at:201});let x=s.snapshot(202);assert.equal(x.observations.grade.status,'DISCONNECTED');assert.equal(x.observations.heart.value,120);assert.equal(x.navigationSource,'PHONE-GPS');
});
test('same provider reconnects with fresh epoch and cannot use stale value',()=>{
 let s=setup();s.ingest(frame('grade',D,5),200);s.disconnect({source:D,at:201});s.connect({source:D,epoch:'d2',at:300,automatic:true});
 assert.equal(s.snapshot(300).observations.grade.value,null);assert.throws(()=>s.ingest(frame('grade',D,5),301),/WRONG-EPOCH/);
 assert.equal(s.ingest(frame('grade',D,5,{epoch:'d2'}),301).status,'OLD-MEASUREMENT');
 assert.equal(s.ingest(frame('grade',D,6,{epoch:'d2',measurementAt:310,receivedAt:315}),315).status,'FIXTURE-CANDIDATE');
});
test('epoch reuse forbidden',()=>{let s=setup();s.disconnect({source:D,at:1});assert.throws(()=>s.connect({source:D,epoch:D+'-1',at:2,automatic:true}),/CONNECTION/);});
test('cumulative counter cannot reset across reconnect',()=>{
 let s=setup();s.ingest(frame('distance',D,100),200);s.disconnect({source:D,at:201});s.connect({source:D,epoch:'d2',at:300,automatic:true});
 assert.equal(s.ingest(frame('distance',D,90,{epoch:'d2',measurementAt:310,receivedAt:320}),320).status,'COUNTER-RESET');
});
test('monotonic study clock refuses rollback',()=>{let s=setup();s.snapshot(100);assert.throws(()=>s.snapshot(99),/MONOTONIC/);});
test('total time vs moving/active/paused are distinct',()=>{
 const s=setup({totalTime:C,activeTime:C,movingTime:C,pausedTime:C});
 for(const [field,value] of Object.entries({totalTime:90,activeTime:75,movingTime:70,pausedTime:15}))s.ingest(frame(field,C,value),200);
 let v=s.snapshot(200).observations;assert.equal(v.totalTime.value,90);assert.equal(v.activeTime.value,75);assert.equal(v.movingTime.value,70);assert.equal(v.pausedTime.value,15);
});
const schedule=Array.from({length:20},(_,i)=>1000*i);
const ride=(id,change={})=>({fixtureOnly:true,ride:id,schedule,samples:schedule.map(slot=>({slot,measurementAt:slot,receivedAt:slot+100,consumedAt:slot+200,clockUncertaintyMs:10})),unperturbed:true,reconnected:true,noAccountDependency:true,...change});
test('three distinct synthetic rides can pass only fixture gate',()=>{
 let r=assessFixtureField('grade',[ride('a'),ride('b'),ride('c')]);assert.equal(r.fixturePass,true);assert.equal(r.gradeQualified,false);assert.equal(r.physicalQualified,false);assert.equal(r.reports[0].maxMs,210);
});
test('two rides insufficient and duplicated ride IDs refused',()=>{
 assert.equal(assessFixtureField('grade',[ride('a'),ride('b')]).fixturePass,false);
 assert.throws(()=>assessFixtureField('grade',[ride('a'),ride('a')]),/FIXTURE-RIDE/);
});
test('missing schedule has no invented loss denominator',()=>{
 let x=assessFixtureField('grade',[ride('a',{schedule:null})]);assert.equal(x.reports[0].status,'UNKNOWN-SCHEDULE');assert.equal(x.reports[0].loss,undefined);
});
test('loss denominator is expected slots; exact 5% fails strict threshold',()=>{
 let a=ride('a');a.samples.pop();let x=assessFixtureField('grade',[a]);assert.equal(x.reports[0].loss,.05);assert.equal(x.reports[0].coverage,.95);assert.equal(x.reports[0].pass,false);
});
test('strict latency includes uncertainty; 2000 ms is not accepted',()=>{
 let a=ride('a');a.samples[0].consumedAt=1990;let x=assessFixtureField('grade',[a]);assert.equal(x.reports[0].late,1);assert.equal(x.reports[0].maxMs,2000);assert.equal(x.reports[0].pass,false);
});
test('duplicate slot does not increase coverage',()=>{
 let a=ride('a');a.samples.pop();a.samples.push(a.samples[0]);let x=assessFixtureField('grade',[a]);assert.equal(x.reports[0].duplicates,1);assert.equal(x.reports[0].received,19);
});
test('no timestamp inferred from receipt; wrong slot invalid',()=>{
 let a=ride('a');a.samples[0].measurementAt=100;let x=assessFixtureField('grade',[a]);assert.equal(x.reports[0].invalid,1);assert.equal(x.reports[0].pass,false);
});
test('recording disturbance, lack of reconnection or account dependency fail test',()=>{
 for(const key of ['unperturbed','reconnected','noAccountDependency']) assert.equal(assessFixtureField('grade',[ride('a',{[key]:false})]).reports[0].pass,false);
});
test('conflicting duplicate fixture slot fails and cannot contribute coverage',()=>{
 const a=ride('a');a.samples.push({...a.samples[0],consumedAt:300});
 const r=assessFixtureField('grade',[a]).reports[0];
 assert.equal(r.conflicts,1);assert.equal(r.fresh,19);assert.equal(r.pass,false);
});
test('transport and consumption delays separately measured',()=>{
 const r=assessFixtureField('grade',[ride('a')]).reports[0];
 assert.equal(r.transportMaxMs,110);assert.equal(r.consumerMaxMs,100);assert.equal(r.maxMs,210);
});

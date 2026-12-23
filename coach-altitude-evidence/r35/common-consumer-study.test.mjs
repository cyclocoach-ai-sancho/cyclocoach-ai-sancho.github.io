import test from 'node:test';
import assert from 'node:assert/strict';
import {createCommonConsumerFixture as create} from './common-consumer-study.mjs';
import {FIELDS} from './telemetry-contract.mjs';
const W=1700000000000;
const make=(sourceMode='DIRECT',opts={})=>create({fixtureOnly:true,explicit:true,atRest:true,mode:'FREE-GPS',sourceMode,wallOrigin:W,monoOrigin:0,clockUncertaintyMs:50,...sourceMode!=='DIRECT'?{initialEpoch:'one'}:{},...opts});
const event=(t,lat=49)=>({kind:'SAMPLE',at:W+t,gps:{status:'OBSERVED',timestamp:W+t,lat,lon:.25,accuracyM:4,altitudeM:80,altitudeAccuracyM:6,speedMps:7},heart:{status:'OBSERVED',timestamp:W+t,value:140,zeroConfirmed:false},cadence:{status:'OBSERVED',timestamp:W+t,value:92,zeroConfirmed:false}});
const control=(p,kind,t)=>p.acceptEvent({kind,at:W+t,...kind==='START'?{provenance:'FIXTURE'}:{}},t);
const record=(field,value,t,seq=1,epoch='one')=>({schema:'CCAI-TELEMETRY-FIXTURE-v1',source:'DURA-FIXTURE',epoch,field,value,unit:FIELDS[field].unit,measurementAt:t,receivedAt:t,clockUncertaintyMs:50,zeroConfirmed:FIELDS[field].zero&&value===0,seq});
const view=(p,t)=>p.snapshot(t);
test('R35J explicit at-rest fixture source only; no real selection',()=>{
 for(const bad of [{fixtureOnly:false},{explicit:false},{atRest:false},{sourceMode:'DURA-LIVE'}])assert.throws(()=>make('DIRECT',bad));
});
test('R35J single common field shape and guards in all four modes',()=>{
 for(const mode of ['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS']){
  const p=make('DIRECT',{mode});control(p,'START',0);const e=event(1000),before=structuredClone(e);p.acceptEvent(e,1000);let r=view(p,1000);
  assert.equal(Object.keys(r.diagnosticFields).length,31);assert.equal(r.diagnosticFields.heart.value,140);assert.equal(r.diagnosticFields.cadence.value,92);assert.equal(r.diagnosticFields.speed.value,7);assert.equal(r.diagnosticFields.altitude.confidence,'GPS-INDICATIVE-FIXTURE');assert.equal(r.diagnosticFields.grade.value,null);
  assert.equal(r.navigationSource,'PHONE-GPS');assert.ok(Object.values(r.coachInputs).every(x=>x===null));assert.equal(r.cadenceTarget,null);assert.equal(r.voiceAllowed,false);assert.equal(r.activationAuthorized,false);assert.deepEqual(e,before);
 }
});
test('R35J local counters explicitly partial, not silently total distance or mean speed',()=>{
 const p=make();control(p,'START',0);p.acceptEvent(event(1000),1000);p.acceptEvent(event(2000,49.000063),2000);
 const r=view(p,2000);assert.ok(r.partialLocalCounters.counters.observedDistanceM>0);assert.equal(r.partialLocalCounters.source,'CALC-FIXTURE');assert.equal(r.diagnosticFields.distance.value,null);assert.equal(r.diagnosticFields.meanSpeed.value,null);assert.equal(r.partialLocalCounters.definitionsEquivalenceProven,false);
});
test('R35J Dura fixture owns multiple fields, never borrows direct fields',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);p.acceptEvent(event(1000),1000);
 for(const [f,v] of [['grade',5],['altitude',123],['speed',8],['activeTime',1],['totalTime',1],['distance',10],['meanSpeed',8],['maxSpeed',8]])p.ingestDura(record(f,v,1000),1000);
 const r=view(p,1000);assert.equal(r.diagnosticFields.grade.value,5);assert.equal(r.diagnosticFields.grade.eligibleForCoach,false);assert.equal(r.diagnosticFields.speed.value,8);
 assert.equal(r.diagnosticFields.heart.value,null);assert.equal(r.diagnosticFields.cadence.value,null);assert.equal(r.gradeQualified,false);assert.equal(r.diagnosticFields.activeTime.source,'DURA-FIXTURE');assert.ok(Object.values(r.coachInputs).every(x=>x===null));
});
test('R35J exact 2s age expires, duplicate neither refreshes nor counts as new',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);p.acceptEvent(event(1000),1000);const d=record('grade',3,1000);p.ingestDura(d,1000);
 assert.equal(view(p,1000).diagnosticFields.grade.newMeasurement,true);
 p.ingestDura(d,1500);assert.equal(view(p,1500).diagnosticFields.grade.newMeasurement,false);
 assert.equal(view(p,2949).diagnosticFields.grade.value,3);assert.equal(view(p,2950).diagnosticFields.grade.value,null);
});
test('R35J local cardio disagreement blocked even after local disappearance, new Dura value required',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);p.acceptEvent(event(1000),1000);p.ingestDura(record('heart',155,1000),1000);
 assert.equal(view(p,1000).diagnosticFields.heart.status,'SOURCE-CONFLICT');
 const a=event(1500);a.heart={status:'UNLINKED',timestamp:null,value:null,zeroConfirmed:false};p.acceptEvent(a,1500);
 assert.equal(view(p,1500).diagnosticFields.heart.value,null);p.ingestDura(record('heart',145,1500,2),1500);
 assert.equal(view(p,1500).diagnosticFields.heart.value,145);
});
test('R35J disconnect no fallback, automatic reconnection same owner with new epoch',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);p.acceptEvent(event(1000),1000);p.ingestDura(record('speed',8,1000),1000);p.disconnectDura(1200);
 const r=view(p,1200);assert.equal(r.diagnosticFields.speed.value,null);assert.equal(r.diagnosticFields.speed.status,'DURA-DISCONNECTED');assert.equal(r.navigationSource,'PHONE-GPS');assert.equal(r.automaticSourceSwitch,false);
 assert.throws(()=>p.reconnectDura({at:1300,epoch:'one',automatic:true}));p.reconnectDura({at:1300,epoch:'two',automatic:true});
 p.ingestDura(record('speed',8,1300,1,'two'),1300);assert.equal(view(p,1300).diagnosticFields.speed.value,null);
 p.ingestDura(record('speed',9,1400,2,'two'),1400);assert.equal(view(p,1400).diagnosticFields.speed.value,9);
});
test('R35J pause/resume hides every field; pre-resume original cannot return',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);p.acceptEvent(event(1000),1000);p.ingestDura(record('grade',3,1000),1000);
 control(p,'PAUSE',1100);assert.ok(Object.values(view(p,1100).diagnosticFields).every(f=>f.value===null));
 control(p,'RESUME',1200);assert.equal(view(p,1200).diagnosticFields.grade.value,null);
 p.ingestDura(record('grade',4,1300,2),1300);assert.equal(view(p,1300).diagnosticFields.grade.value,4);
 control(p,'STOP',1400);assert.equal(view(p,1400).diagnosticFields.grade.value,null);
});
test('R35J missing or malformed field invalidates without automatic fallback',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);p.acceptEvent(event(1000),1000);p.ingestDura(record('grade',4,1000),1000);p.ingestDura(record('speed',8,1000),1000);
 const bad={...record('grade',0,1200,2),zeroConfirmed:false};p.ingestDura(bad,1200);const r=view(p,1200);
 assert.equal(r.diagnosticFields.grade.value,null);assert.equal(r.diagnosticFields.speed.value,8);
 const envelope={...record('speed',9,1300,2),latitude:49};p.ingestDura(envelope,1300);assert.equal(view(p,1300).diagnosticFields.speed.status,'HOLD-INVALID-ENVELOPE');
 assert.throws(()=>p.reconnectDura({at:1350,epoch:'two',automatic:true}));p.reconnectDura({at:1350,epoch:'two',explicit:true,atRest:true});
});
test('R35J direct bad source, false zero and stale observation withheld',()=>{
 const p=make();control(p,'START',0);const e=event(1000);e.cadence.value=0;e.gps.speedMps=0;p.acceptEvent(e,1000);
 const r=view(p,1000);assert.equal(r.diagnosticFields.cadence.value,null);assert.equal(r.diagnosticFields.speed.value,null);assert.equal(r.diagnosticFields.heart.value,140);
 assert.equal(view(p,2950).diagnosticFields.heart.value,null);assert.throws(()=>p.ingestDura(record('speed',8,3000),3000));
});
test('R35J invalid session event holds all fields and counters',()=>{
 const p=make();control(p,'START',0);p.acceptEvent(event(1000),1000);
 assert.throws(()=>control(p,'RESUME',1200));const r=view(p,1200);assert.equal(r.state,'HOLD');assert.ok(Object.values(r.diagnosticFields).every(x=>x.value===null));assert.equal(r.partialLocalCounters.counters,null);
});
test('R35J raw coordinates not exported and GPS missing not replaced with Dura data',()=>{
 const p=make('DURA-FIXTURE');control(p,'START',0);const e=event(1000);e.gps={status:'ABSENT',timestamp:null,lat:null,lon:null,accuracyM:null,altitudeM:null,altitudeAccuracyM:null,speedMps:null};const before=structuredClone(e);p.acceptEvent(e,1000);p.ingestDura(record('altitude',123,1000),1000);const r=view(p,1000);
 assert.deepEqual(e,before);assert.equal(r.navigationSource,'PHONE-GPS');assert.equal(r.navigationAuthorized,false);assert.equal(r.diagnosticFields.altitude.value,123);assert.equal(JSON.stringify(r).includes('"lat"'),false);
});

test('R35J explicit hybrid source per field: Dura grade, independently selected direct sensors',()=>{
 const p=make('HYBRID-FIXTURE',{duraFields:['grade','altitude']});control(p,'START',0);p.acceptEvent(event(1000),1000);
 p.ingestDura(record('grade',4,1000),1000);p.ingestDura(record('altitude',123,1000),1000);
 const a=view(p,1000);assert.equal(a.diagnosticFields.grade.source,'DURA-FIXTURE');assert.equal(a.diagnosticFields.altitude.value,123);assert.equal(a.diagnosticFields.heart.source,'POLAR-FIXTURE');assert.equal(a.diagnosticFields.cadence.value,92);
 p.disconnectDura(1100);const b=view(p,1100);assert.equal(b.diagnosticFields.grade.value,null);assert.equal(b.diagnosticFields.altitude.value,null);assert.equal(b.diagnosticFields.heart.value,140);assert.equal(b.diagnosticFields.speed.value,7);
 p.reconnectDura({at:1200,epoch:'two',automatic:true});const c=view(p,1200);assert.equal(c.diagnosticFields.heart.value,140);assert.equal(c.diagnosticFields.grade.value,null);
});
test('R35J hybrid field ownership fixed; a Dura frame cannot overwrite direct-owned heart',()=>{
 const p=make('HYBRID-FIXTURE',{duraFields:['grade']});control(p,'START',0);p.acceptEvent(event(1000),1000);p.ingestDura(record('grade',4,1000),1000);p.ingestDura(record('heart',155,1000),1000);
 const r=view(p,1000);assert.equal(r.diagnosticFields.heart.value,140);assert.equal(r.diagnosticFields.grade.status,'HOLD-INVALID-ENVELOPE');assert.equal(r.automaticSourceSwitch,false);
});
test('R35J hybrid requires explicit supported unique field selection, no implicit takeover',()=>{
 for(const duraFields of [undefined,[],['grade','grade'],['profileAltitude'],['heart','cadence','speed','altitude']])assert.throws(()=>make('HYBRID-FIXTURE',{duraFields}));
 assert.throws(()=>make('DIRECT',{duraFields:['grade']}));
});

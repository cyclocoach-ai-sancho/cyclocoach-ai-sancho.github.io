import test from 'node:test';
import assert from 'node:assert/strict';
import {createDuraFusionReplay,liveDuraAvailability} from './dura-source-arbiter.mjs';
import {normalizeSample,beginJournal,appendJournal,verifyJournal} from '../../native-activity/r32r/journal.mjs';
import {createPassiveObserver} from '../../native-activity/r32an/passive-observer.mjs';
import {forward,inverse} from '../legacy/banc-r20e-axes-routiers/lambert93.mjs';

const t=1800000000000,base=forward(48,2),loc=m=>inverse(base[0]+m,base[1]),modes=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS'];
const sample=(i,{gps=true,hr=130,cadence=90,m=(i-1)*10}={})=>{
 const p=loc(m),at=t+i*1000;
 return normalizeSample({at,position:gps?{timestamp:at,coords:{latitude:p.lat,longitude:p.lon,accuracy:3,altitude:123,altitudeAccuracy:5,speed:10}}:null,heart:{linked:true,valid:true,value:hr,timestamp:at},cadence:{linked:true,valid:true,value:cadence,timestamp:at}});
};
const value=(value,unit,measuredAt,zeroConfirmed=false)=>({value,unit,measuredAt,zeroConfirmed});
function frame(i,{epoch='fixture-1',seq=i,at=t+i*1000,measuredAt=at,grade=5,heart=130,cadence=90,distance=i*10,...extra}={}){
 return {schema:'CCAI-DURA-FIXTURE-v1',epoch,seq,receivedAt:at,fields:{heart:heart===null?null:value(heart,'bpm',measuredAt),cadence:cadence===null?null:value(cadence,'rpm',measuredAt,cadence===0),speed:value(12,'m/s',measuredAt),altitude:value(155,'m',measuredAt),grade:grade===null?null:value(grade,'%',measuredAt),distance:value(distance,'m',measuredAt),...extra}};
}
const make=(mode='FREE-GPX')=>createDuraFusionReplay({mode,explicit:true,fixtureOnly:true});
const select=(o,source='DURA-FIXTURE',epoch='fixture-1')=>o.select({source,atRest:true,explicit:true,sessionEpoch:source==='DIRECT'?null:epoch});
test('real DURA access still unestablished; only explicit labelled replay; all four modes',()=>{
 assert.equal(liveDuraAvailability().realProtocolAvailable,false);
 assert.throws(()=>createDuraFusionReplay({mode:'FREE-GPS',explicit:true}),/FIXTURE/);
 for(const mode of modes){const o=make(mode);assert.throws(()=>o.select({source:'DURA-LIVE',explicit:true,atRest:true}),/SELECTION/);select(o);let r=o.read(sample(1),{fixtureFrame:frame(1)});assert.equal(r.observations.grade.value,5);assert.equal(r.observations.grade.source,'DURA-FIXTURE');assert.equal(r.gradeQualified,false);assert.equal(r.cadenceTarget,null);assert.equal(r.navigationSource,'PHONE-GPS');assert.equal(r.activationAuthorized,false);assert.equal(r.voiceAllowed,false)}
});
test('navigation fix never uses DURA altitude/speed/position; raw sample preserved; missing phone fix stays absent',()=>{
 const o=make();select(o);
 const x=sample(1),before=structuredClone(x),r=o.read(x,{fixtureFrame:frame(1)});
 assert.deepEqual(x,before);assert.equal(r.navigationFix.speedMps,10);assert.equal(r.navigationFix.altitudeM,123);assert.equal(r.observations.speed.value,12);assert.equal(r.observations.altitude.value,155);
 const n=o.read(sample(2,{gps:false}),{fixtureFrame:frame(2)});assert.equal(n.navigationFix,null);assert.equal(n.observations.grade.value,5);
});
test('frame loss never freezes old slope forever, duplicate packets do not refresh underlying time',()=>{
 const o=make();select(o);const f=frame(1);
 assert.equal(o.read(sample(1),{fixtureFrame:f}).observations.grade.newMeasurement,true);
 const next=o.read(sample(2),{fixtureFrame:f});assert.equal(next.observations.grade.newMeasurement,false);assert.equal(next.observations.grade.measuredAt,t+1000);
 // A fresh packet may carry an older sensor reading; original timestamp still ages.
 const newer=frame(3,{seq:2,measuredAt:t+1000,distance:10});
 assert.equal(o.read(sample(3),{fixtureFrame:newer}).observations.grade.newMeasurement,false);
 const late=o.read(sample(5));assert.equal(late.observations.grade.status,'STALE');assert.equal(late.observations.grade.value,null);assert.ok(late.navigationFix);
});
test('loss/invalid frame holds DURA, no automatic source switch, direct sensors selectable only at rest',()=>{
 const o=make();select(o);o.read(sample(1),{fixtureFrame:frame(1)});o.disconnect();
 const held=o.read(sample(2),{fixtureFrame:frame(2)});assert.equal(held.observations.heart.value,null);assert.equal(held.automaticSourceSwitch,false);assert.ok(held.navigationFix);
 assert.throws(()=>o.select({source:'DIRECT',explicit:true,atRest:false}),/A-L-ARRET/);select(o,'DIRECT');
 const own=o.read(sample(3),{fixtureFrame:frame(3)});assert.equal(own.observations.heart.source,'POLAR-DIRECT');assert.equal(own.observations.cadence.source,'WAHOO-DIRECT');assert.equal(own.observations.grade.value,null);assert.equal(own.observations.speed.value,10);
 assert.throws(()=>select(o),/EPOCH/);
 select(o,'DURA-FIXTURE','new');const stale=o.read(sample(4),{fixtureFrame:frame(4)});assert.equal(stale.telemetryStatus,'HOLD-RESELECT-AT-REST');assert.ok(stale.navigationFix)
});
test('contradictory synchronized values refused; no averaging or inferred grade; zero distinct from absence',()=>{
 const o=make();select(o);let r=o.read(sample(1),{fixtureFrame:frame(1,{heart:150,grade:null,cadence:100})});
 assert.equal(r.comparisons.heart,'DISAGREE');assert.equal(r.observations.heart.status,'CONFLICT');assert.equal(r.observations.cadence.value,null);assert.equal(r.observations.grade.value,null);
 // No direct observation in this tick. Explicit simulated zero preserved,
 // but it never becomes a correction request.
 const x=sample(2);x.cadence={status:'UNLINKED',value:null,timestamp:null,zeroConfirmed:false};
 r=o.read(x,{fixtureFrame:frame(2,{cadence:0,grade:0})});assert.equal(r.observations.cadence.value,0);assert.equal(r.observations.cadence.zeroConfirmed,true);assert.equal(r.observations.grade.value,0);assert.equal(r.cadenceTarget,null);
 r=o.read(sample(3),{fixtureFrame:frame(3,{grade:null,cadence:null})});assert.equal(r.observations.grade.value,null);assert.equal(r.observations.cadence.value,null);assert.equal(r.observations.cadence.status,'UNAVAILABLE')
});
test('wrong units, invented coordinates, future timestamps, packet gaps, conflicting duplicate and distance regression hold',()=>{
 const wrongUnit=frame(2);wrongUnit.fields.grade.unit='degree';
 const falseZero=frame(2,{cadence:0});falseZero.fields.cadence.zeroConfirmed=false;
 const sameStamp=frame(2,{measuredAt:t+1000,grade:6,distance:10});
 const invalids=[
  wrongUnit,
  frame(2,{grade:50}),
  {...frame(2),lat:48,lon:2},
  frame(2,{measuredAt:t+3000}),
  frame(2,{seq:4}),
  frame(2,{seq:1}),
  frame(2,{distance:1}),
  falseZero,
  sameStamp
 ];
 for(const f of invalids){const o=make();select(o);o.read(sample(1),{fixtureFrame:frame(1)});const r=o.read(sample(2),{fixtureFrame:f});assert.equal(r.telemetryStatus,'HOLD-RESELECT-AT-REST');assert.equal(r.observations.grade.value,null);assert.ok(r.navigationFix)}
});
test('R32 durable journal and passive route projection identical during DURA interruption, all measures remain separate',async()=>{
 const id='12345678-1234-1234-1234-123456789abc',a=await beginJournal(id,t,{provenance:'FIXTURE'});
 const s=Array.from({length:31},(_,i)=>sample(i+1));const j=await appendJournal(a.header,[...s,{kind:'STOP',at:t+32000}]);const before=[a.row,...j.rows];
 const verified=await verifyJournal(j.header,before);
 const item={type:'trace',segments:[Array.from({length:15},(_,i)=>({...loc(i*100),ele:123}))]},contextDigest='a'.repeat(64),makeObserver=()=>{const p=createPassiveObserver({item,source:'imported',contextDigest});p.start(a.header,{contextDigest});return p};
 const directObs=makeObserver(),duraObs=makeObserver(),o=make();select(o);
 for(let i=1;i<=31;i++){const e=verified.rows[i].event,h={id,count:i+1,status:'RECORDING',startAt:t};if(i===12)o.disconnect();
  const r=o.read(e,{fixtureFrame:i<12?frame(i):null});
  assert.equal(r.navigationFix.lat,e.gps.lat);
  directObs.accept(e,h);duraObs.accept(e,h);assert.deepEqual(duraObs.summary(),directObs.summary());
 }
 assert.ok(duraObs.summary().progressM>=290);assert.equal(duraObs.summary().navigationAuthorized,false);assert.equal((await verifyJournal(j.header,before)).verified,true);assert.equal(verified.header.head,j.header.head);
});

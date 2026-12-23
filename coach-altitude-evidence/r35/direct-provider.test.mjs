import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectProviderFixture as create} from './direct-provider.mjs';
const W=1700000000000;
const make=opts=>create({mode:'FREE-GPS',fixtureOnly:true,wallOrigin:W,monoOrigin:0,clockUncertaintyMs:50,...opts});
function sample(t=100,offset=0){
 const timestamp=W+t-offset;
 return {kind:'SAMPLE',at:W+t,gps:{status:'OBSERVED',timestamp,lat:47,lon:0,accuracyM:4,altitudeM:80,altitudeAccuracyM:6,speedMps:7},heart:{status:'OBSERVED',timestamp,value:140,zeroConfirmed:false},cadence:{status:'OBSERVED',timestamp,value:92,zeroConfirmed:false}};
}
const view=(p,t)=>p.snapshot(t).observations;
test('R35D fixture only and explicit clock mapping',()=>{
 assert.throws(()=>make({fixtureOnly:false}));assert.throws(()=>make({wallOrigin:undefined}));assert.throws(()=>make({clockUncertaintyMs:-1}));
});
test('R35D direct four fields with source timestamps, no position or grade',()=>{
 const p=make();p.accept(sample(100,30),200);const s=p.snapshot(300);
 assert.equal(s.observations.speed.value,7);assert.equal(s.observations.speed.measurementAt,70);assert.equal(s.observations.speed.receivedAt,200);assert.equal(s.observations.speed.ageMs,280);
 assert.equal(s.observations.heart.source,'POLAR-FIXTURE');assert.equal(s.observations.cadence.source,'WAHOO-FIXTURE');assert.equal(s.observations.altitude.confidence,'GPS-INDICATIVE-FIXTURE');
 assert.equal(s.observations.grade.value,null);assert.equal(s.gradeQualified,false);assert.equal(s.cadenceTarget,null);assert.equal(s.coachPrescriptionActive,false);
 assert.equal(JSON.stringify(s).includes('"lat"'),false);
});
test('R35D all four modes retain phone navigation and all guards',()=>{
 for(const mode of ['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS']){
  const p=make({mode});p.accept(sample(),100);const s=p.snapshot(100);assert.equal(s.navigationSource,'PHONE-GPS');assert.equal(s.activationAuthorized,false);assert.equal(s.voiceAllowed,false);
 }
});
test('R35D duplicated original notifications do not refresh receipt or age',()=>{
 const p=make();p.accept(sample(),100);p.accept(sample(1500,1400),1500);
 assert.equal(view(p,1500).heart.receivedAt,100);assert.equal(view(p,2049).heart.value,140);assert.equal(view(p,2050).heart.value,null);
});
test('R35D false or expired timestamps fail closed',()=>{
 const p=make();p.accept(sample(100),99);assert.equal(view(p,99).heart.value,null);
 p.accept(sample(200),3000);assert.equal(view(p,3000).heart.value,null);
 assert.throws(()=>p.snapshot(2999));
});
test('R35D missing cadence invalidates immediately without affecting other sources',()=>{
 const p=make();p.accept(sample(),100);const a=sample(200);a.cadence={status:'UNLINKED',timestamp:null,value:null,zeroConfirmed:false};p.accept(a,200);
 assert.equal(view(p,200).cadence.value,null);assert.equal(view(p,200).heart.value,140);
 p.accept(sample(300,200),300);assert.equal(view(p,300).cadence.value,null);p.accept(sample(400),400);assert.equal(view(p,400).cadence.value,92);
});
test('R35D confirmed zero cadence only; GPS zero speed not confirmed',()=>{
 const p=make();let a=sample();a.cadence.value=0;a.gps.speedMps=0;p.accept(a,100);
 assert.equal(view(p,100).cadence.value,null);assert.equal(view(p,100).speed.value,null);
 a=sample(200);a.cadence.value=0;a.cadence.zeroConfirmed=true;p.accept(a,200);assert.equal(view(p,200).cadence.value,0);
});
test('R35D indicative altitude requires known accuracy, never a barometer',()=>{
 const p=make();let a=sample();a.gps.altitudeAccuracyM=null;p.accept(a,100);assert.equal(view(p,100).altitude.value,null);assert.equal(view(p,100).speed.value,7);
 a=sample(200);a.gps.altitudeAccuracyM=20;p.accept(a,200);assert.equal(view(p,200).altitude.barometric,false);
 a=sample(300);a.gps.altitudeAccuracyM=21;p.accept(a,300);assert.equal(view(p,300).altitude.value,null);
});
test('R35D inaccurate GPS invalidates both GPS fields, not BLE',()=>{
 const p=make();p.accept(sample(),100);const a=sample(200);a.gps.accuracyM=26;p.accept(a,200);const v=view(p,200);
 assert.equal(v.altitude.value,null);assert.equal(v.speed.value,null);assert.equal(v.heart.value,140);
});
test('R35D conflicting repeated time invalidates rather than updating',()=>{
 const p=make();p.accept(sample(),100);const a=sample(200,100);a.heart.value=145;p.accept(a,200);assert.equal(view(p,200).heart.value,null);
 p.accept(sample(300,200),300);assert.equal(view(p,300).heart.value,null);p.accept(sample(400),400);assert.equal(view(p,400).heart.value,140);
});
test('R35D pause masks everything and replay cannot restore any field',()=>{
 const p=make();p.accept(sample(),100);p.invalidate(150);assert.equal(view(p,150).speed.value,null);
 p.accept(sample(200,100),200);assert.equal(view(p,200).heart.value,null);p.accept(sample(300),300);assert.equal(view(p,300).heart.value,140);
});
test('R35D unrecognized event cannot be treated as valid or leak fields',()=>{
 const p=make();p.accept(sample(),100);p.accept({kind:'START',at:W+200,provenance:'DEVICE'},200);const v=view(p,200);
 for(const f of ['speed','altitude','heart','cadence'])assert.equal(v[f].value,null);
});
test('R35D delayed but previously unseen pre-interruption sample cannot resume observations',()=>{
 const p=make();p.accept(sample(),100);p.invalidate(300);p.accept(sample(350,150),350);assert.equal(view(p,350).heart.value,null);
 p.accept(sample(400),400);assert.equal(view(p,400).heart.value,140);
});

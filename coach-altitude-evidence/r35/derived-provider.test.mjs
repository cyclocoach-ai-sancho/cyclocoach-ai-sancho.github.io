import test from 'node:test';
import assert from 'node:assert/strict';
import {createDerivedProviderFixture as create} from './derived-provider.mjs';
const W=1700000000000;
const make=()=>create({mode:'FREE-GPS',fixtureOnly:true,wallOrigin:W,monoOrigin:0,clockUncertaintyMs:50});
const control=(p,kind,t)=>p.accept({kind,at:W+t,...kind==='START'?{provenance:'FIXTURE'}:{}},t);
const sample=(t,lat=47,speed=6)=>({kind:'SAMPLE',at:W+t,gps:{status:'OBSERVED',timestamp:W+t,lat,lon:0,accuracyM:4,altitudeM:80,altitudeAccuracyM:6,speedMps:speed},heart:{status:'UNLINKED',timestamp:null,value:null,zeroConfirmed:false},cadence:{status:'UNLINKED',timestamp:null,value:null,zeroConfirmed:false}});
test('R35E explicit chronos distinguish active, paused and interrupted time',()=>{
 const p=make();control(p,'START',0);control(p,'PAUSE',1000);control(p,'RESUME',3000);control(p,'INTERRUPT',5000);control(p,'RESUME',8000);control(p,'STOP',9000);
 const s=p.snapshot(9000);assert.equal(s.counters.elapsedMs,9000);assert.equal(s.counters.recordingMs,2000);assert.equal(s.counters.pausedMs,2000);assert.equal(s.counters.interruptedMs,5000);assert.equal(s.counters.unclassifiedRecordingMs,2000);
});
test('R35E accepted consecutive fixes yield observed rolling statistics only',()=>{
 const p=make();control(p,'START',0);p.accept(sample(1000),1000);p.accept(sample(2000,47.000054),2000);
 const s=p.snapshot(2000);assert.equal(s.counters.observedRollingMs,1000);assert.ok(s.counters.observedDistanceM>5&&s.counters.observedDistanceM<7);assert.equal(s.counters.observedMaxGpsSpeedMps,6);
 for(const k of ['distanceM','movingTimeMs','meanSpeedMps','maxSpeedMps','elevationGainM','cadenceTarget'])assert.equal(s[k],null);
});
test('R35E no extrapolation across gap, pause, or invalid GPS',()=>{
 const p=make();control(p,'START',0);p.accept(sample(1000),1000);p.accept(sample(5000,47.000216),5000);control(p,'PAUSE',6000);control(p,'RESUME',9000);p.accept(sample(10000,47.0004),10000);
 const a=sample(11000,47.00045);a.gps.status='INACCURATE';a.gps.accuracyM=50;p.accept(a,11000);p.accept(sample(12000,47.0005),12000);
 assert.equal(p.snapshot(12000).counters.observedDistanceM,null);
});
test('R35E stale snapshots do not extrapolate chronos or offer current counters',()=>{
 const p=make();control(p,'START',0);p.accept(sample(1000),1000);
 assert.equal(p.snapshot(2949).counters.elapsedMs,1000);assert.equal(p.snapshot(2950).counters,null);
});
test('R35E GPS zero, impossible or inconsistent step never credits moving time',()=>{
 const p=make();control(p,'START',0);p.accept(sample(1000,47,0),1000);p.accept(sample(2000,47.000054),2000);p.accept(sample(3000,47.01),3000);
 assert.equal(p.snapshot(3000).counters.observedRollingMs,0);
});
test('R35E invalid transition, device start and clock regression rejected',()=>{
 const p=make();assert.throws(()=>p.accept({kind:'START',at:W,provenance:'DEVICE'},0));assert.throws(()=>p.accept(sample(1000),1000));
 control(p,'START',0);assert.throws(()=>control(p,'RESUME',1000));control(p,'STOP',1000);assert.throws(()=>p.accept(sample(2000),2000));assert.throws(()=>p.snapshot(999));
});
test('R35E snapshots never expose coordinates or prescriptions',()=>{
 const p=make();control(p,'START',0);p.accept(sample(1000),1000);const s=p.snapshot(1000);
 assert.equal(s.navigationAuthorized,false);assert.equal(s.gradeQualified,false);assert.equal(s.coachPrescriptionActive,false);assert.equal(JSON.stringify(s).includes('"lat"'),false);
});
test('R35E duplicate fix does not shorten or double count the rolling interval',()=>{
 const p=make();control(p,'START',0);p.accept(sample(1000),1000);
 const a=sample(1500);a.gps.timestamp=W+1000;p.accept(a,1500);p.accept(sample(2000,47.000054),2000);
 assert.equal(p.snapshot(2000).counters.observedRollingMs,1000);assert.equal(p.snapshot(2000).counters.rollingPairs,1);
});

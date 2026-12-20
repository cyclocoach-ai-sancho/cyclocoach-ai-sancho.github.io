import test from 'node:test';
import assert from 'node:assert/strict';
import {createExtraEvidence} from './extra-evidence.mjs';
const p=(timestamp,accuracy=4)=>({timestamp,coords:{latitude:48,longitude:2,accuracy,altitude:123,altitudeAccuracy:8,speed:5,heading:80}});
test('unique, fresh fixes, precision classes, omitted raw coordinates, GNSS altitude descriptive',()=>{
 const x=createExtraEvidence(1000,{routeDeclared:true});
 x.fix(p(1100),1150,true,'SUR-TRACE',1.2);
 x.fix(p(1100),1200,true,'SUR-TRACE',1.2);
 x.fix(p(2000,22),2010,false);
 x.fix(p(3000,8),3010,true,'RACCORDEMENT-CANDIDAT',2.4);
 const r=x.snapshot(3100);
 assert.equal(r.callbackCount,4);assert.equal(r.duplicateOrOutOfOrderCallbacks,1);assert.equal(r.acceptedUniqueFixes,2);assert.equal(r.accuracyBinsM.le5,1);assert.equal(r.accuracyBinsM.le25,1);assert.equal(r.rejection.accuracy,1);assert.equal(r.gpsAltitudeAvailable,2);assert.equal(r.maxGapBetweenAcceptedFixTimestampsMs,1900);assert.equal(r.routeModes['SUR-TRACE'],1);assert.equal(r.routeTransitions,1);assert.equal(r.phoneStartUnixMs,1000);assert.equal(r.phoneEndUnixMs,3100);assert.equal(r.routeGuidanceActive,false);assert.ok(!JSON.stringify(r).includes('latitude'));
});
test('unrelated route never produces route correspondence counts; missing altitude is unknown',()=>{
 const x=createExtraEvidence(1000);const a=p(2000);a.coords.altitude=null;a.coords.altitudeAccuracy=null;x.fix(a,2010,true,'SUR-TRACE',10);const r=x.snapshot(2020);assert.deepEqual(r.routeModes,{});assert.equal(r.gpsAltitudeAvailable,0);assert.equal(r.observerCalls,0);assert.equal(r.firstOnTraceDelayMs,null)
});

test('a future timestamp cannot poison later valid callback ordering',()=>{
 const x=createExtraEvidence(1000);x.fix(p(999999),1200,false);x.fix(p(1300),1310,true);const r=x.snapshot(1400);assert.equal(r.rejection.staleOrFuture,1);assert.equal(r.acceptedUniqueFixes,1);assert.equal(r.duplicateOrOutOfOrderCallbacks,0)
});

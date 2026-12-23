import test from 'node:test';
import assert from 'node:assert/strict';
import {COMPARISON_PILOTS,compareFixtureAfterStop,compareFixtureAggregate} from './telemetry-comparison.mjs';
function args(field='heart',n=60,delta=2){
 const q=COMPARISON_PILOTS[field],samples=Array.from({length:n},(_,i)=>({timestamp:i*1000,value:field==='grade'||field==='speed'?5:100,definition:q.definition,unit:q.unit,segment:'a'}));
 return {field,fixtureOnly:true,stopped:true,matchingReference:true,referenceSource:q.reference,reference:samples,observed:samples.map(x=>({...x,value:x.value+delta}))};
}
test('STOP and matching exact reference explicitly required; fixtures only',()=>{
 for(const k of ['fixtureOnly','stopped','matchingReference'])assert.throws(()=>compareFixtureAfterStop({...args(),[k]:false}),/STOP-MATCH/);
});
test('FC descriptive paired pilot only, with signed and absolute metrics',()=>{
 const r=compareFixtureAfterStop(args());assert.equal(r.pairs,60);assert.equal(r.bias,2);assert.equal(r.p95Absolute,2);assert.equal(r.fixtureWithinPilot,true);assert.equal(r.activationAuthorized,false);assert.equal(r.physicalQualified,false);
});
test('drop below minimum 60 avoids false precision',()=>{let r=compareFixtureAfterStop(args('heart',59));assert.equal(r.status,'INSUFFICIENT-PAIRS');assert.equal(r.p95Absolute,null);assert.equal(r.fixtureWithinPilot,false)});
test('units and definitions explicit; active and total time never interchangeable',()=>{
 let a=args('activeTime');a.observed[0].definition=COMPARISON_PILOTS.totalTime.definition;assert.throws(()=>compareFixtureAfterStop(a),/DEFINITION/);
 a=args('speed');a.observed[0].unit='km/h';assert.throws(()=>compareFixtureAfterStop(a),/DEFINITION/);
});
test('ambiguity, gaps and reuse are rejected',()=>{
 let a=args('heart',2);a.observed=[{...a.observed[0],timestamp:500}];let r=compareFixtureAfterStop(a);assert.equal(r.ambiguous,1);assert.equal(r.pairs,0);
 a=args('heart',2);a.reference=[a.reference[0]];r=compareFixtureAfterStop(a);assert.equal(r.pairs,1);assert.equal(r.unpaired,1);
});
test('different declared continuity segment not matched',()=>{let a=args();a.observed=a.observed.map(x=>({...x,segment:'b'}));assert.equal(compareFixtureAfterStop(a).pairs,0);});
test('grade FIT not independent reference and cannot qualify grade',()=>{
 assert.equal(compareFixtureAfterStop({...args('grade',60,.2),referenceSource:'FIT-SAME-RIDE'}).status,'WRONG-REFERENCE');
 let r=compareFixtureAfterStop(args('grade',60,.2));assert.equal(r.fixtureWithinPilot,true);assert.equal(r.gradeQualified,false);assert.equal(r.fitIndependentReferenceProven,false);
});
test('pilot fails above p95; no implied device accuracy',()=>{let r=compareFixtureAfterStop(args('heart',60,6));assert.equal(r.fixtureWithinPilot,false);assert.equal(r.referenceAccuracyCertified,false)});
function agg(field='distance',v=1000,other=1010){const def=field==='distance'?'DISTANCE-SAME-INTERVAL-METHOD':field==='elevationGain'?'ELEVATION-GAIN-SAME-METHOD':'ELEVATION-LOSS-SAME-METHOD'; const raw={unit:'m',definition:def,interval:'same-stop',method:'same-declared-filter'};return {field,fixtureOnly:true,stopped:true,matchingReference:true,observed:{...raw,value:other},reference:{...raw,value:v}}}
test('aggregate compares same interval and method only',()=>{
 let a=agg(),r=compareFixtureAggregate(a);assert.equal(r.fixtureWithinPilot,true);assert.equal(r.delta,10);a.observed.method='another';assert.equal(compareFixtureAggregate(a).status,'NOT-COMPARABLE');
});
test('zero reference not percent error; gains remain descriptive',()=>{let r=compareFixtureAggregate(agg('elevationGain',0,8));assert.equal(r.relativeError,null);assert.equal(r.fixtureWithinPilot,true);assert.equal(r.gradeQualified,false);});

test('impossible numeric field values refused',()=>{let a=args('speed');a.observed[0].value=-1;assert.throws(()=>compareFixtureAfterStop(a),/DEFINITION/);});

import test from 'node:test';import assert from 'node:assert/strict';
import {runSyntheticStudy,reviewPriorAggregate} from './grade-stability-r33k.mjs';
const study=runSyntheticStudy(),pick=(name,w=100,m=40,a=.15)=>study.scenarios.find(s=>s.name===name).policies.find(p=>p.windowMeters===w&&p.minMeters===m&&p.margin===a);
test('all frozen policies and scenarios, counts reconcile, no qualification flags',()=>{
 assert.equal(study.scenarios.length,6);for(const s of study.scenarios){assert.equal(s.policies.length,24);for(const p of s.policies){assert.equal(p.stableMatch+p.wrongStable,p.stable);assert.equal(p.censored+p.observedLatencies,p.transitions);assert.ok(p.coverage>=0&&p.coverage<=1)}}
 assert.equal(study.roadGradeQualified,false);assert.equal(study.cadenceTargetAuthorized,false);assert.equal(study.activationAuthorized,false);
});
test('long steps produce measured spatial lag; short plateaus can be missed, not declared false',()=>{
 const long=pick('LONG-STEPS'),short=pick('SHORT-STEPS');assert.ok(long.observedLatencies>0&&long.maxLatencyMeters>=20);assert.ok(short.censored>0);assert.ok(short.perTransition.some(x=>x.latency===null));
});
test('near-threshold abstention and reset after discontinuity remain explicit',()=>{
 assert.ok(pick('NEAR-BOUNDARIES').coverage<pick('LONG-STEPS').coverage);const d=pick('DISCONTINUITY');assert.ok(d.observedLatencies>0);assert.ok(d.stable<d.samples);
});
test('independent aggregate checker rejects malformed/contradictory counts',()=>{
 const windows=[40,60,80,100].map(windowMeters=>({windowMeters,raw:{sampled:100,changes:20},candidates:[40,80,120].flatMap(minMeters=>[.15,.25].map(margin=>({minMeters,margin,stableCoverage:.45,reduction:.5,counts:{stable:45,pending:20,uncertain:35,unavailable:0,changes:10,presentationTransitions:21}})))}));
 const r={schema:'R33A-private-grade-stability-v1',windows};const x=reviewPriorAggregate(r);assert.equal(x.candidates,24);assert.equal(x.majorityCoverage,0);assert.equal(x.majorityAndNoMoreVisibleTransitions,0);assert.equal(x.priorCohortReprocessed,false);
 const y=structuredClone(r);y.windows[0].candidates[0].counts.pending++;assert.throws(()=>reviewPriorAggregate(y),/COUNTS/);
});

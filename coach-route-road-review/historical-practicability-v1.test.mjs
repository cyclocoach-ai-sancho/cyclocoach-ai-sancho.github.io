import test from 'node:test';import assert from 'node:assert/strict';
import {projectSourceWay,sourceSegmentTiles,observationTile,buildHistoryIndex,prepareTimedPair,matchHistoricalSample,createHistoricalEvidence} from './historical-practicability-v1.mjs';
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const dataset='osm-'+'a'.repeat(64),a=[.1,49],b=[.1,49.0001],c=[.1,49.0002];
const feature=(id,coords,tags={})=>({properties:{osm_id:id,all_tags:{highway:'residential',...tags}},geometry:{type:'LineString',coordinates:coords}});
const source=(features)=>buildHistoryIndex(features.flatMap(f=>[...projectSourceWay(f,dataset)]));
const segment=([...projectSourceWay(feature(1,[a,b]),dataset)])[0];
const lerp=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
const sub=(e,l=.05,r=.95)=>({a:lerp(e.a,e.b,l),b:lerp(e.a,e.b,r)});
const observe=(f)=>{const index=source([f]),e=[...projectSourceWay(f,dataset)][0];return matchHistoricalSample(index,sub(e))};
test('real road evidence distinct from source surface, no universal or automatic inclusion',()=>{
 const r=observe(feature(1,[a,b]));assert.equal(r.status,'UNIQUE-SOURCE-CHAIN');assert.equal(r.tagReason,'uncertain-noncycleway-excluded');assert.equal(r.candidateType,'UNKNOWN-ORDINARY-SURFACE');assert.ok(r.segmentObservation);assert.equal(r.surfaceProvenByFit,false);assert.equal(r.automaticInclusionAuthorized,false);
 const bag=createHistoricalEvidence();bag.observe(r,{activityKind:'road',day:100});bag.observe(r,{activityKind:'road',day:100});assert.ok(bag.summary().categories['INSUFFICIENT-INDEPENDENT-DAYS|uncertain-noncycleway-excluded']);
 bag.observe(r,{activityKind:'road',day:101});assert.ok(bag.summary().categories['REPEATED-UNKNOWN-SURFACE-REVIEW|uncertain-noncycleway-excluded']);assert.equal(bag.summary().activationAuthorized,false)
});
test('explicit loose surface / access / one-way direction exclusions never promoted by repetition',()=>{
 for(const t of [{surface:'gravel'},{bicycle:'no'},{surface:'asphalt',oneway:'-1'}]){const r=observe(feature(1,[a,b],t)),bag=createHistoricalEvidence();assert.ok(['EXCLUSION-REMAINS','EXPLICIT-OR-UNRESOLVED-DIRECTION'].includes(r.candidateType));for(const day of [100,101,102])bag.observe(r,{activityKind:'road',day});assert.ok(Object.keys(bag.summary().categories).every(k=>k.startsWith('REPEATED-EXCLUSION-CONFLICT')));assert.equal(bag.summary().automaticInclusionAuthorized,false)}
});
test('parallel way blocks positive evidence even when one has hard surface',()=>{
 const r=matchHistoricalSample(source([feature(1,[a,b],{surface:'asphalt'}),feature(2,[[.10003,49],[.10003,49.0001]])]),sub(segment));assert.equal(r.status,'AMBIGUOUS');assert.equal(r.segmentObservation,undefined);
});
test('adjacent segments in one chain not fake ambiguity, but no extrapolation across vertex',()=>{
 const e=[...projectSourceWay(feature(1,[a,b,c]),dataset)],idx=source([feature(1,[a,b,c])]);const r=matchHistoricalSample(idx,{a:lerp(e[0].a,e[0].b,.8),b:lerp(e[1].a,e[1].b,.2)});assert.equal(r.status,'UNIQUE-SOURCE-CHAIN');assert.equal(r.segmentObservation,null)
});
test('partial small observations do not make full-road proof and reverse days do not combine',()=>{
 const idx=source([feature(1,[a,b])]),bag=createHistoricalEvidence(),r=matchHistoricalSample(idx,sub(segment,.1,.4)),full=matchHistoricalSample(idx,sub(segment));
 for(const day of [100,101,102])bag.observe(r,{activityKind:'road',day});assert.ok(Object.keys(bag.summary().categories).every(k=>k.startsWith('INSUFFICIENT')));
 const b2=createHistoricalEvidence();b2.observe(full,{activityKind:'road',day:100});b2.observe(matchHistoricalSample(idx,{a:sub(segment).b,b:sub(segment).a}),{activityKind:'road',day:101});assert.equal(b2.summary().directedSegments,2);assert.ok(Object.keys(b2.summary().categories).every(k=>k.startsWith('INSUFFICIENT')));
 assert.throws(()=>bag.observe(full,{activityKind:'indoor',day:103}),/ACTIVITE-NON-QUALIFIEE/)
});
test('large time/distance gap not interpolated; tiles include buffered midpoint across boundary',()=>{
 const make=(lat,time)=>({lat,lon:.1,time});assert.equal(prepareTimedPair(make(49,1),make(49.0001,20)).status,'PAIR-UNQUALIFIED');assert.equal(prepareTimedPair(make(49,1),make(49.01,2)).status,'PAIR-UNQUALIFIED');assert.ok(prepareTimedPair(make(49,1),make(49.0001,2)).samples.length>=1);
 const e={a:[9998,100],b:[10003,100]};assert.ok(sourceSegmentTiles(e).includes(observationTile([9999,102],[10003,102])));assert.equal(matchHistoricalSample(source([]),sub(segment)).status,'NO-SOURCE-CANDIDATE');
});
test('differing source revisions cannot be mixed',()=>{assert.throws(()=>buildHistoryIndex([segment,{...segment,dataset:'osm-'+'b'.repeat(64)}]),/SOURCE-REVISION/)});

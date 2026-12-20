import test from 'node:test';import assert from 'node:assert/strict';
import {prepareDepartureProjectionV4} from './departure-projection-v4.mjs';
import {makePackV4,rebuildV4FromPacks} from './pack-v4.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',box=[48.98,.08,49.03,.13];
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),nodes=[node(1,49,.1),node(2,49,.11),node(3,49.01,.11),node(4,49.01,.1),node(5,49.00005,.1),node(6,49.00005,.11),node(7,48.999,.105),node(8,49.001,.105)];
const way=(id,n,tags={})=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...tags}}),loop=[way(10,[1,2]),way(20,[2,3]),way(30,[3,4]),way(40,[4,1])];
const raw=(ways=loop,boxes=[box])=>({dataset,snapshot,boxes,nodes,ways,relations:[]});
const packs=async(ways=loop,boxes=[box])=>Promise.all(boxes.map((b,i)=>makePackV4(raw(ways,boxes),b,{id:'zone-'+i,source:'synthetic'})));
const prepare=async(ways=loop,boxes=[box])=>prepareDepartureProjectionV4(await packs(ways,boxes));
const mid={lat:49,lon:.105},nowMs=100000,fix={...mid,accuracyM:5,timestampMs:nowMs-1000};
test('middle of unique axis gives endpoints and distance; explicit selection computes loop only from graph node',async()=>{
 const p=await prepare(),r=p.inspectFix(fix,{nowMs});assert.equal(r.reason,'UNIQUE-ADMITTED-AXIS');assert.equal(r.suggestions.length,2);assert.ok(r.axis.fraction>.49&&r.axis.fraction<.51);assert.ok(r.suggestions.every(s=>s.alongAxisM>300));assert.equal(r.gpsAssociationProven,false);
 const t=p.loopsFromSelectedHint(fix,{nowMs,nodeId:1,routeOptions:{minKm:2,maxKm:6,targetKm:4}});assert.equal(t.reason,'CANDIDATES');assert.ok(t.selected.alongAxisM>300);for(const r of t.route.candidates){assert.equal(r.edges[0].from,1);assert.equal(r.edges.at(-1).to,1);assert.equal(r.actualDepartureKnown,false)}assert.equal(t.offNetworkAccessProven,false);
 assert.equal(p.loopsFromSelectedHint(fix,{nowMs,nodeId:3}).reason,'SELECTION-NOT-IN-CURRENT-HINTS')
});
test('excluded parallel way is not erased by filtering; admitted parallel way is equally ambiguous',async()=>{
 for(const tags of [{surface:'gravel'},{bicycle:'no'},{}]){const p=await prepare([...loop,way(50,[5,6],tags)]),r=p.inspectFix(fix,{nowMs});assert.equal(r.reason,'AMBIGUOUS-AXES');assert.equal(r.suggestions.length,0);assert.equal(r.nearbySegments,2)}
 const p=await prepare([way(50,[5,6],{surface:'gravel'})]);assert.equal(p.inspectFix(fix,{nowMs}).reason,'NO-ADMITTED-AXIS')
});
test('common exact junction is one unconfirmed node, crossing without shared node is not',async()=>{
 const p=await prepare(),r=p.inspectFix({...fix,lat:49,lon:.1},{nowMs});assert.equal(r.reason,'SHARED-NODE-HYPOTHESIS');assert.equal(r.suggestions[0].nodeId,1);
 const crossing=[...loop,way(60,[7,8])];const q=await prepare(crossing);assert.equal(q.studyPosition(mid).reason,'AMBIGUOUS-AXES')
});
test('freshness, unknown or excessive accuracy, outside coverage, and no nearby axes distinguish reasons',async()=>{
 const p=await prepare();assert.equal(p.inspectFix({...fix,timestampMs:nowMs-11000},{nowMs}).reason,'STALE-OR-INVALID-FIX');assert.equal(p.inspectFix({...fix,timestampMs:nowMs+1},{nowMs}).reason,'STALE-OR-INVALID-FIX');assert.equal(p.inspectFix({...fix,accuracyM:null},{nowMs}).reason,'ACCURACY-UNKNOWN');assert.equal(p.inspectFix({...fix,accuracyM:26},{nowMs}).reason,'FIX-TOO-IMPRECISE');assert.equal(p.studyPosition({lat:48.98001,lon:.1}).reason,'MAP-NOT-COVERED');assert.equal(p.studyPosition({lat:49.02,lon:.12}).reason,'NO-AXIS');assert.equal(p.studyPosition({lat:10,lon:1}).reason,'UNSUPPORTED-PROJECTION');assert.equal(p.studyPosition(mid,{signal:{aborted:true}}).reason,'INTERRUPTED');
});
test('raw source is opt-in; digest failures and index budgets refuse preparation',async()=>{
 const ps=await packs();assert.equal((await rebuildV4FromPacks(ps)).source,undefined);assert.equal((await rebuildV4FromPacks(ps,{includeSource:true})).source.ways.length,4);const bad=JSON.parse(ps[0]);bad.body.elements[0].lat+=.001;await assert.rejects(prepareDepartureProjectionV4([JSON.stringify(bad)]),/DIGEST/);await assert.rejects(prepareDepartureProjectionV4(ps,{maxIndexEntries:1}),/INDEX-BUDGET/);
});

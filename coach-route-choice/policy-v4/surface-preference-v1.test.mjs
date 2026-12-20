import test from 'node:test';import assert from 'node:assert/strict';
import {buildSourceRoadGraph} from './source-graph-v4.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {newExclusionLedger,updateExclusion,applyPersonalExclusions,previewRouteSurfaceV4,rankSurfaceCandidatesV4,generateSurfacePreferredLoopsV4,surfaceCategory} from './surface-preference-v1.mjs';
import {createLocalSurfacePreferences,surfacePreviewText} from './surface-preference-local-v1.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z';
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),nodes=[node(1,49,.1),node(2,49,.11),node(3,49.01,.11),node(4,49.01,.1),node(5,49,.12),node(6,49.01,.12)];
const way=(id,n,tags={})=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...tags}});
const hard={surface:'asphalt'},ways=[way(10,[1,2],hard),way(20,[2,3],hard),way(30,[3,4],hard),way(40,[4,1],hard),way(50,[2,5]),way(60,[5,6]),way(70,[6,3])];
const g=(ws=ways,ds=dataset,rels=[])=>buildSourceRoadGraph({dataset:ds,snapshot,boxes:[[48,.01,50,1]],ways:ws,nodes,relations:rels});
const all=g(),opts={minKm:1,maxKm:10,targetKm:4,limit:10,maxOverlap:1,rootWaypoints:false};
const routes=generateLoopsV4(all,{...opts,root:2}).candidates;
test('hard surface labels, unreported ordinary and officially confirmed cycleway exceptions separate',()=>{
 assert.equal(surfaceCategory({qualification:'hard-surface-candidate'}),'DECLARED-HARD');assert.equal(surfaceCategory({qualification:'ordinary-road-surface-unreported'}),'UNREPORTED');assert.equal(surfaceCategory({qualification:'cycleway-unknown-official-exception'}),'UNREPORTED');assert.equal(surfaceCategory({qualification:'cycleway-loose-exception'}),'DECLARED-LOOSE-CYCLEWAY-EXCEPTION');assert.throws(()=>surfaceCategory({qualification:'fake'}));
});
test('surface route preview recomputes denominator, labels, cap and never claims field proof',()=>{
 const mixed=routes.find(r=>r.surfaceUnreportedKm>0),p=previewRouteSurfaceV4(all,mixed,{maxUnreportedPercent:0});
 assert.equal(p.status,'UNREPORTED-LIMIT-EXCEEDED');assert.ok(p.unreportedPercent>0);assert.ok(Math.abs(p.declaredHardPercent+p.unreportedPercent+p.looseCyclewayExceptionPercent-100)<1e-8);assert.equal(p.unreportedKm,p.ordinaryUnreportedKm);assert.ok(surfacePreviewText(p).some(x=>x.includes('Plafond dépassé')));assert.equal(p.surfaceProvenInField,false);assert.equal(p.navigationAuthorized,false);
 assert.throws(()=>previewRouteSurfaceV4(all,{...mixed,distanceKm:mixed.distanceKm+1}));assert.throws(()=>previewRouteSurfaceV4(all,mixed,{maxUnreportedPercent:-1}));
});
test('confirmed hard routes preferred ahead of unreported despite class cost, zero cap enforced',()=>{
 const p=rankSurfaceCandidatesV4(all,routes,{targetKm:6,limit:10,maxOverlap:1});assert.equal(p.candidates[0].surface.declaredHardPercent,100);assert.ok(p.candidates.some(r=>r.surface.unreportedPercent>0));
 const q=rankSurfaceCandidatesV4(all,routes,{targetKm:6,limit:10,maxOverlap:1,maxUnreportedPercent:0});assert.ok(q.candidates.length);assert.ok(q.candidates.every(x=>x.surface.unreportedPercent===0));assert.ok(q.counts['UNREPORTED-LIMIT-EXCEEDED']>0);
});
test('exact personal exclusion applies both directions, no nearby way or entire way swept in; explicit undo',()=>{
 const base=newExclusionLedger(all),edge=all.edges.find(e=>e.wayId===10);
 assert.throws(()=>updateExclusion(all,base,{edge,reason:'UNSUITABLE-SURFACE',expectedRevision:0}));
 const led=updateExclusion(all,base,{edge,reason:'UNSUITABLE-SURFACE',expectedRevision:0,userConfirmed:true});
 const overlay=applyPersonalExclusions(all,led);assert.equal(overlay.edges.length,all.edges.length-2);assert.ok(overlay.edges.every(e=>e.wayId!==10));assert.equal(all.edges.filter(e=>e.wayId===10).length,2);
 const p=previewRouteSurfaceV4(all,routes.find(r=>r.edges.some(e=>e.wayId===10)),{ledger:led});assert.equal(p.status,'PERSONAL-EXCLUSION');assert.throws(()=>applyPersonalExclusions(g(ways,'osm-'+'b'.repeat(64)),led),/STALE/);
 const restored=updateExclusion(all,led,{edge,action:'REMOVE',expectedRevision:1,userConfirmed:true});assert.equal(applyPersonalExclusions(all,restored).edges.length,all.edges.length);
});
test('removing a parallel identity cannot promote ambiguous physical link',()=>{
 const graph=g([...ways,way(99,[1,2],hard)]),edge=graph.edges.find(e=>e.wayId===99),led=updateExclusion(graph,newExclusionLedger(graph),{edge,reason:'UNSUITABLE-ROAD',userConfirmed:true,expectedRevision:0});const overlay=applyPersonalExclusions(graph,led);
 assert.ok(overlay.edges.every(e=>![10,99].includes(e.wayId)));
});
test('two actual bounded V4 searches, personal exclusions and cap applied before proposals',()=>{
 const r=generateSurfacePreferredLoopsV4(all,{...opts,departureNode:2,maxUnreportedPercent:0});assert.ok(r.candidates.length);assert.ok(r.candidates.every(x=>x.surface.unreportedPercent===0));assert.equal(r.passes.length,2);assert.equal(r.exhaustive,false);
 const edge=all.edges.find(e=>e.wayId===10),ledger=updateExclusion(all,newExclusionLedger(all),{edge,reason:'UNSUITABLE-ROAD',userConfirmed:true,expectedRevision:0});
 const q=generateSurfacePreferredLoopsV4(all,{...opts,departureNode:2,ledger,maxUnreportedPercent:100});assert.ok(q.candidates.length);assert.ok(q.candidates.every(c=>c.edges.every(e=>e.wayId!==10)));assert.equal(q.activationAuthorized,false);assert.equal(generateSurfacePreferredLoopsV4(all,{...opts,signal:{aborted:true}}).status,'INTERRUPTED');
});
test('local preference survives reopening, rejects stale revisions and map changes, no automatic approval',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},s=createLocalSurfacePreferences(all,storage);assert.equal(s.read().maxUnreportedPercent,100);
 s.setCap(25,{expectedRevision:0,userConfirmed:true});assert.throws(()=>s.setCap(50,{expectedRevision:0,userConfirmed:true}));const edge=all.edges.find(e=>e.wayId===50);s.reportSegment({edge,reason:'UNSUITABLE-SURFACE',expectedRevision:1,userConfirmed:true});
 const t=createLocalSurfacePreferences(all,storage).read();assert.equal(t.revision,2);assert.equal(t.maxUnreportedPercent,25);assert.equal(t.ledger.entries.length,1);assert.throws(()=>createLocalSurfacePreferences(g(ways,'osm-'+'b'.repeat(64)),storage).read(),/STALE/);
});

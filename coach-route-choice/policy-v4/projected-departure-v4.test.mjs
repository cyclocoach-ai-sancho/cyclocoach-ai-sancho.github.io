import test from 'node:test';import assert from 'node:assert/strict';
import {splitSelectedAxisV4} from './projected-departure-v4.mjs';
import {prepareDepartureProjectionV4} from './departure-projection-v4.mjs';
import {generateDepartureLoopsV4} from './departure-loops-v4.mjs';
import {buildSourceRoadGraph} from './source-graph-v4.mjs';
import {makePackV4} from './pack-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',box=[48.98,.08,49.03,.13];
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),nodes=[node(1,49,.1),node(2,49,.11),node(3,49.01,.11),node(4,49.01,.1),node(5,49,.09),node(6,49.00005,.1),node(7,49.00005,.11)];
const way=(id,n,tags={})=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...tags}}),loop=[way(10,[1,2]),way(20,[2,3]),way(30,[3,4]),way(40,[4,1])];
const raw=(ways=loop,relations=[])=>({dataset,snapshot,boxes:[box],nodes,ways,relations}),g=(ways=loop,relations=[])=>buildSourceRoadGraph(raw(ways,relations));
const axis={from:1,to:2,wayId:10,fraction:.4,forward:true,reverse:true};
const e=(from,to,wayId)=>({from,to,wayId}),key=a=>a.from+':'+a.to+':'+a.wayId;
const rel={type:'relation',id:100,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:10,role:'from'},{type:'node',ref:2,role:'via'},{type:'way',ref:20,role:'to'}]};
const req={minKm:2,maxKm:7,targetKm:4};
function verify(derived,c,root){assert.equal(c.edges[0].from,root);assert.equal(c.edges.at(-1).to,root);let d=0;for(let i=0;i<c.edges.length;i++){const a=c.edges[i];if(i)assert.ok(derived.transition(c.edges[i-1],a));d+=metres(derived.nodes.get(a.from),derived.nodes.get(a.to))}assert.ok(Math.abs(d/1000-c.distanceKm)<1e-8);assert.equal(c.actualDepartureKnown,false)}
test('split is transient, preserves lengths, orientations and all transitions at real vertices',()=>{
 const original=g(loop,[rel]),before=original.edges.map(key),r=splitSelectedAxisV4(original,axis),n=r.departureNode,derived=r.graph;
 assert.ok(!original.nodes.has(n));assert.deepEqual(original.edges.map(key),before);assert.equal(derived.edges.length,original.edges.length+2);assert.equal(r.projection.virtual,true);assert.ok(Math.abs(r.projection.partFromM+r.projection.partToM-r.projection.originalLengthM)<.001);assert.ok(Math.abs(r.projection.partFromM/r.projection.originalLengthM-.4)<1e-6);
 assert.ok(derived.transition(e(1,n,10),e(n,2,10)));assert.ok(derived.transition(e(2,n,10),e(n,1,10)));assert.equal(derived.transition(e(1,n,10),e(n,1,10)),false);assert.equal(derived.transition(e(n,2,10),e(2,3,20)),false);assert.equal(derived.transition(e(1,n,999),e(n,2,10)),false);
 const incoming=a=>a.wayId===10?e(n,a.to,10):a,outgoing=a=>a.wayId===10?e(a.from,n,10):a;
 for(const a of original.edges)for(const b of original.edges)if(a.to===b.from)assert.equal(derived.transition(incoming(a),outgoing(b)),original.transition(a,b));
 assert.throws(()=>splitSelectedAxisV4(derived,axis),/GRAPH/)
});
test('one-way axis can close via legal directed continuation, cannot create a reverse edge',()=>{
 const original=g([way(10,[1,2],{oneway:'yes'}),...loop.slice(1)]),r=splitSelectedAxisV4(original,{...axis,reverse:false}),n=r.departureNode;
 assert.equal(r.graph.edges.some(a=>a.from===n&&a.to===1),false);
 const routes=generateDepartureLoopsV4(r.graph,{...req,departureNode:n});assert.equal(routes.candidates.length,1);const c=routes.candidates[0];verify(r.graph,c,n);assert.equal(c.edges[0].to,2);assert.equal(c.edges.at(-1).from,1);assert.ok(r.graph.transition(c.edges.at(-1),c.edges[0]))
});
test('endpoint unchanged; ambiguity, nonexistent orientation, excluded axis and invalid fraction refused',()=>{
 const graph=g(),r=splitSelectedAxisV4(graph,{...axis,fraction:0});assert.equal(r.graph,graph);assert.equal(r.departureNode,1);assert.equal(r.projection.virtual,false);assert.equal(splitSelectedAxisV4(graph,{...axis,fraction:1}).departureNode,2);
 assert.throws(()=>splitSelectedAxisV4(graph,{...axis,fraction:1.2}),/AXIS/);assert.throws(()=>splitSelectedAxisV4(graph,{...axis,reverse:false}),/AXIS-NOT/);assert.throws(()=>splitSelectedAxisV4(g([...loop,way(50,[1,2])]),axis),/AXIS-NOT/);assert.throws(()=>splitSelectedAxisV4(g([way(10,[1,2],{surface:'gravel'}),...loop.slice(1)]),axis),/AXIS-NOT/);assert.throws(()=>splitSelectedAxisV4(graph,axis,{signal:{aborted:true}}),/INTERRUPTED/)
});
test('middle of an unavoidable access branch uses only the needed part of the stem',()=>{
 const original=g([...loop,way(50,[5,1])]),r=splitSelectedAxisV4(original,{from:5,to:1,wayId:50,fraction:.6,forward:true,reverse:true});
 const route=generateDepartureLoopsV4(r.graph,{...req,departureNode:r.departureNode}).candidates[0];verify(r.graph,route,r.departureNode);assert.equal(route.accessEdgeCountEachWay,1);assert.ok(Math.abs(route.accessKm-2*r.projection.partToM/1000)<1e-8);assert.ok(!route.edges.some(a=>a.from===5||a.to===5))
});
test('explicit freshly recomputed exact axis selection uses the projected point, not a fictional GPS connector',async()=>{
 const p=await prepareDepartureProjectionV4([await makePackV4(raw(),box,{id:'zone',source:'synthetic'})]),nowMs=100000,fix={lat:49.00002,lon:.105,timestampMs:nowMs-1000,accuracyM:9};
 const hint=p.inspectFix(fix,{nowMs});assert.equal(hint.reason,'UNIQUE-ADMITTED-AXIS');assert.ok(hint.suggestions[0].alongAxisM>300);
 const q=p.loopsFromProjectedAxis(fix,{nowMs,selectedAxis:hint.axis,routeOptions:req});assert.equal(q.reason,'CANDIDATES');assert.equal(q.projection.virtual,true);assert.ok(q.projection.offsetFromPositionM<3);assert.ok(q.projection.partFromM>300&&q.projection.partToM>300);assert.equal(q.gpsAssociationProven,false);assert.equal(q.offNetworkAccessProven,false);assert.equal(q.route.candidates[0].edges[0].from,q.departureNode);assert.equal(q.route.candidates[0].edges.at(-1).to,q.departureNode);
 assert.equal(p.loopsFromProjectedAxis(fix,{nowMs,selectedAxis:{...hint.axis,fraction:.2}}).reason,'SELECTION-NOT-IN-CURRENT-HINTS');assert.equal(p.loopsFromProjectedAxis(fix,{nowMs:nowMs+20000,selectedAxis:hint.axis}).reason,'SELECTION-NOT-IN-CURRENT-HINTS');
 const mixed=await prepareDepartureProjectionV4([await makePackV4(raw([...loop,way(50,[6,7],{surface:'gravel'})]),box,{id:'zone',source:'synthetic'})]);assert.equal(mixed.loopsFromProjectedAxis(fix,{nowMs,selectedAxis:hint.axis}).reason,'SELECTION-NOT-IN-CURRENT-HINTS')
});

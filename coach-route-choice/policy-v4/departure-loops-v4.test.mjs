import test from 'node:test';import assert from 'node:assert/strict';
import {generateDepartureLoopsV4,departureNodeHintsV4} from './departure-loops-v4.mjs';
import {buildSourceRoadGraph} from './source-graph-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z';
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),nodes=[node(1,49,.1),node(2,49,.11),node(3,49.01,.11),node(4,49.01,.1),node(5,49,.09),node(6,49,.08),node(7,49.02,.11)];
const way=(id,n,tags={})=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...tags}});
const loop=[way(10,[1,2]),way(20,[2,3]),way(30,[3,4]),way(40,[4,1])],access=[way(50,[1,5]),way(60,[5,6])],ways=[...loop,...access,way(70,[3,7])];
const rel=(id,from,to,via)=>({type:'relation',id,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:from,role:'from'},{type:'node',ref:via,role:'via'},{type:'way',ref:to,role:'to'}]});
const g=(ws=ways,rs=[])=>buildSourceRoadGraph({dataset,snapshot,boxes:[[48,0,50,1]],ways:ws,nodes,relations:rs});
const req={departureNode:6,minKm:1,maxKm:10,targetKm:6};
function verify(graph,c){
 const es=c.edges,n=c.accessEdgeCountEachWay;
 assert.equal(es[0].from,c.departureNode);assert.equal(es.at(-1).to,c.departureNode);
 for(let i=1;i<es.length;i++){assert.notEqual(es[i-1].from,es[i].to);assert.ok(graph.transition(es[i-1],es[i]))}
 assert.ok(Math.abs(es.reduce((s,e)=>s+metres(graph.nodes.get(e.from),graph.nodes.get(e.to)),0)/1000-c.distanceKm)<1e-8);
 assert.ok(Math.abs(c.loopKm+c.accessKm-c.distanceKm)<1e-8);
 const central=es.slice(n,es.length-n);assert.equal(new Set(central.map(e=>e.from)).size,central.length);assert.equal(central[0].from,central.at(-1).to);
 for(let i=0;i<n;i++){const a=es[i],b=es.at(-1-i);assert.equal(a.from,b.to);assert.equal(a.to,b.from);assert.equal(a.wayId,b.wayId)}
 assert.equal(c.activationAuthorized,false);assert.equal(c.gpsAssociationProven,false)
}
test('known leaf departure uses only unavoidable access, no unrelated dead-end spur',()=>{const graph=g(),r=generateDepartureLoopsV4(graph,req);assert.equal(r.reason,'CANDIDATES');assert.equal(r.candidates.length,1);const c=r.candidates[0];verify(graph,c);assert.equal(c.accessEdgeCountEachWay,2);assert.equal(c.accessIsUnavoidableInCandidateGraph,true);assert.ok(!c.edges.some(e=>e.wayId===70));assert.equal(c.anchorNode,1)});
test('departure already on cycle needs no common stem; total distance request applies',()=>{const graph=g(),r=generateDepartureLoopsV4(graph,{...req,departureNode:2});assert.equal(r.candidates[0].accessKm,0);verify(graph,r.candidates[0]);assert.equal(generateDepartureLoopsV4(graph,{...req,minKm:.1,maxKm:1,targetKm:.5}).reason,'ACCESS-EXCEEDS-REQUEST')});
test('alternate loop direction if access turn is forbidden; both directions forbidden give none',()=>{let graph=g(ways,[rel(100,50,10,1)]),r=generateDepartureLoopsV4(graph,req);assert.equal(r.candidates.length,1);verify(graph,r.candidates[0]);assert.equal(r.candidates[0].edges[2].wayId,40);graph=g(ways,[rel(100,50,10,1),rel(101,50,40,1)]);assert.equal(generateDepartureLoopsV4(graph,req).candidates.length,0);graph=g(ways,[rel(100,10,50,1),rel(101,40,50,1)]);assert.equal(generateDepartureLoopsV4(graph,req).candidates.length,0)});
test('one-way or blocked access, ambiguous parallel identity, and tree-only graph do not invent connector',()=>{assert.equal(generateDepartureLoopsV4(g([...loop,...access.slice(0,1),way(60,[5,6],{oneway:'yes'})]),req).reason,'NO-TWO-WAY-ACCESS');assert.equal(generateDepartureLoopsV4(g([...loop,...access.slice(0,1),way(60,[5,6],{surface:'gravel'})]),req).candidates.length,0);assert.equal(generateDepartureLoopsV4(g([...ways,way(99,[1,5])]),req).candidates.length,0);assert.equal(generateDepartureLoopsV4(g(access),req).reason,'NO-CYCLIC-COMPONENT')});
test('nearby position yields unconfirmed hints only, even when coordinate exactly equals node',()=>{const graph=g(),r=departureNodeHintsV4(graph,{position:nodes[5],radiusM:50});assert.equal(r.reason,'UNCONFIRMED-HINTS');assert.deepEqual(r.nodes,[{nodeId:6,distanceM:0}]);assert.equal(r.gpsAssociationProven,false);assert.equal(r.offNetworkAccessProven,false);assert.equal(departureNodeHintsV4(graph,{position:{lat:48,lon:0},radiusM:50}).reason,'NO-NODE-IN-SEARCH-RADIUS')});
test('bounded and interrupted access or loop searches never invent paths',()=>{const graph=g();assert.equal(generateDepartureLoopsV4(graph,{...req,maxAccessWork:1}).reason,'ACCESS-WORK-LIMIT');assert.equal(generateDepartureLoopsV4(graph,{...req,maxWork:1}).reason,'LOOP-SEARCH-LIMIT');assert.equal(generateDepartureLoopsV4(graph,{...req,signal:{aborted:true}}).reason,'INTERRUPTED')});
test('shared unavoidable access does not suppress two disjoint loop variants',()=>{
 const ns=[...nodes.map(n=>n.id===5?node(5,49,.03):n.id===6?node(6,49,.01):n),node(8,48.99,.1),node(9,48.99,.09),node(10,49,.09)];
 const ws=[...loop,...access,way(80,[1,8]),way(90,[8,9]),way(100,[9,10]),way(110,[10,1])];
 const graph=buildSourceRoadGraph({dataset,snapshot,boxes:[[48,0,50,1]],ways:ws,nodes:ns,relations:[]});
 const r=generateDepartureLoopsV4(graph,{departureNode:6,minKm:10,maxKm:25,targetKm:16,maxOverlap:0,limit:3});
 assert.equal(r.candidates.length,2);
 for(const c of r.candidates){verify(graph,c);assert.ok(c.accessKm/c.distanceKm>.7);assert.equal(c.mainRoadKm,0);assert.ok(Math.abs(c.surfaceUnreportedKm-c.distanceKm)<1e-8)}
});

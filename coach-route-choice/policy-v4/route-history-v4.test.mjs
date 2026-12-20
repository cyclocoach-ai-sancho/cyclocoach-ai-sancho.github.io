import test from 'node:test';import assert from 'node:assert/strict';
import {prepareRouteHistoryV4} from './route-history-v4.mjs';
import {makePackV4, rebuildV4FromPacks} from './pack-v4.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {splitSelectedAxisV4} from './projected-departure-v4.mjs';
import {generateDepartureLoopsV4} from './departure-loops-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',box=[48.98,.08,49.03,.13];
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),nodes=[node(1,49,.1),node(2,49,.11),node(3,49.01,.11),node(4,49.01,.1),node(5,49,.09),node(6,48.99,.09),node(7,48.99,.1),node(8,49.00003,.1),node(9,49.00003,.11)];
const way=(id,n,tags={})=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...tags}}),loop=[way(10,[1,2]),way(20,[2,3]),way(30,[3,4]),way(40,[4,1])],other=[way(50,[1,5]),way(60,[5,6]),way(70,[6,7]),way(80,[7,1])];
const raw=(ways=[...loop,...other])=>({dataset,snapshot,boxes:[box],nodes,ways,relations:[]});
async function setup(ways){const ps=[await makePackV4(raw(ways),box,{id:'zone',source:'synthetic'})],{graph}=await rebuildV4FromPacks(ps),history=await prepareRouteHistoryV4(ps);return {graph,history}}
function trace(a,b,f0,f1){const n=Math.ceil(metres(a,b)*Math.abs(f1-f0)/9);return Array.from({length:n+1},(_,i)=>{const f=f0+(f1-f0)*i/n;return {lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,time:i+1}})}
const ride=(id,f0=.2,f1=.5)=>({id,activityKind:'road',segments:[trace(nodes[0],nodes[1],f0,f1)]});
const req={root:1,minKm:2,maxKm:5,targetKm:4};
function routes(g){return generateLoopsV4(g,req).candidates}
test('union of partial intervals counts each physical fraction once across rides, reverse passage included',async()=>{
 const {graph,history}=await setup(),c=routes(graph).find(c=>c.edges.some(e=>e.wayId===10));assert.ok(c);
 const none=history.evaluateRoute(c);assert.equal(none.historyStatus,'NO-QUALIFIED-HISTORY');assert.equal(none.recordedOverlapKm,0);assert.equal(none.noveltyProven,false);
 assert.equal(history.addRide(ride('a',.2,.5)).reason,'RECORDED');assert.equal(history.addRide(ride('a',.2,.5)).reason,'DUPLICATE');assert.equal(history.addRide(ride('b',.7,.4)).reason,'RECORDED');assert.equal(history.addRide({...ride('indoor'),activityKind:'indoor'}).reason,'NOT-ROAD');
 const r=history.evaluateRoute(c),len=metres(nodes[0],nodes[1])/1000;
 assert.ok(Math.abs(r.recordedOverlapKm-len*.5)<.004,[r.recordedOverlapKm,len]);assert.ok(Math.abs(r.largestSingleRideOverlapKm-len*.3)<.004);assert.equal(r.ridesCompared,2);assert.equal(r.ridesWithOverlap,2);assert.ok(Math.abs(r.recordedOverlapKm+r.noIdentifiedPassageKm-r.distanceKm)<1e-8);assert.equal(r.positions.length,c.edges.length+1);assert.equal(r.elevationGain,null);assert.equal(r.noveltyProven,false)
});
test('recorded-overlap order prefers lower observed repetition, not automatic selection or invented novelty',async()=>{
 const {graph,history}=await setup(),cs=routes(graph),known=cs.find(c=>c.edges.some(e=>e.wayId===10)),other=cs.find(c=>c.edges.some(e=>e.wayId===50));assert.ok(known&&other);
 const input=[{route:known},{route:other}];assert.deepEqual(history.compareCandidates(input,{targetKm:4}).leastRecordedOverlapOrder,[0,1]);history.addRide(ride('a'));const r=history.compareCandidates(input,{targetKm:4});assert.deepEqual(r.leastRecordedOverlapOrder,[1,0]);assert.equal(r.historyRankingAvailable,true);assert.equal(r.automaticSelection,false);assert.equal(r.candidates[1].historyStatus,'NO-EXACT-OVERLAP-IDENTIFIED')
});
test('near excluded parallel source is ambiguous; no false credit and atomic interrupted/limited scans',async()=>{
 const {graph,history}=await setup([...loop,...other,way(90,[8,9],{surface:'gravel'})]),c=routes(graph).find(c=>c.edges.some(e=>e.wayId===10));
 assert.equal(history.addRide(ride('a'),{maxSamples:1}).reason,'HISTORY-SAMPLE-LIMIT');assert.equal(history.addRide(ride('a'),{signal:{aborted:true}}).reason,'INTERRUPTED');assert.equal(history.summary().rides,0);history.addRide(ride('a'));assert.equal(history.evaluateRoute(c).recordedOverlapKm,0)
});
test('transient midpoint uses both portions, preserves distance, refuses tampered projection or route',async()=>{
 const {graph,history}=await setup(),s=splitSelectedAxisV4(graph,{from:1,to:2,wayId:10,fraction:.4,forward:true,reverse:true}),r=generateDepartureLoopsV4(s.graph,{departureNode:s.departureNode,minKm:2,maxKm:5,targetKm:4}).candidates[0];assert.ok(r);
 history.addRide(ride('one',.2,.7));const v=history.evaluateRoute(r,{projection:s.projection});assert.ok(Math.abs(v.recordedOverlapKm-.5*metres(nodes[0],nodes[1])/1000)<.004);assert.deepEqual(v.positions[0],{lat:s.projection.position.lat,lon:s.projection.position.lon,distanceM:0,elevation:null});assert.equal(v.positions.at(-1).lat,v.positions[0].lat);assert.throws(()=>history.evaluateRoute(r,{projection:{...s.projection,fraction:.5}}),/PROJECTION-BINDING/);assert.throws(()=>history.evaluateRoute({...r,distanceKm:r.distanceKm+1},{projection:s.projection}),/DISTANCE/)
});

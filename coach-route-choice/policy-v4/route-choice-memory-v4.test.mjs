import test from 'node:test';import assert from 'node:assert/strict';
import {footprintIdV4,compareFootprintsV4,validateFootprintV4} from './route-footprint-v4.mjs';
import {newPresentedProposalV4,updateProposalV4,checkProposalV4} from './route-choice-memory-v4.mjs';
import {prepareRouteHistoryV4} from './route-history-v4.mjs';
import {makePackV4,rebuildV4FromPacks} from './pack-v4.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {splitSelectedAxisV4} from './projected-departure-v4.mjs';
import {generateDepartureLoopsV4} from './departure-loops-v4.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',profile='road-exclusion-v4';
const f=(segments,uniqueM)=>({schema:'CCAI-route-footprint-v4-v1',dataset,snapshot,profile,segments,uniqueM});
const s=(from,to,wayId,lengthM,intervals)=>({from,to,wayId,lengthM,intervals});
const cover='a'.repeat(64),fit='b'.repeat(64),present={proposalId:'p1',coverageId:cover,routeKm:5,atMs:10,displayed:true};
test('physical coverage intersects partial intervals, refuses incompatible source or inconsistent length',async()=>{
 const a=f([s(1,2,10,100,[[0,.5]])],50),b=f([s(1,2,10,100,[[.25,.75]])],50),r=compareFootprintsV4(a,b);
 assert.equal(r.commonKm,.025);assert.equal(r.candidateShare,.5);assert.equal(r.noveltyProven,false);assert.notEqual(await footprintIdV4(a),await footprintIdV4(b));assert.equal(compareFootprintsV4(a,{...b,dataset:'osm-'+'c'.repeat(64)}).compatible,false);
 assert.equal(compareFootprintsV4(a,f([s(1,2,10,101,[[.25,.75]])],50.5)).reason,'INCONSISTENT-SEGMENT-LENGTH');assert.throws(()=>validateFootprintV4({...a,uniqueM:80}),/LENGTH/);assert.throws(()=>validateFootprintV4(f([s(1,2,10,100,[[0,.5],[.4,.7]])],80)),/INTERVAL/)
});
test('presentation, choice and FIT association cannot be confused; timestamp and explicit choice required',()=>{
 assert.throws(()=>newPresentedProposalV4({...present,displayed:false}),/PRESENTATION/);const a=newPresentedProposalV4(present);assert.equal(a.choice,'NONE');assert.equal(a.associations.length,0);
 assert.throws(()=>updateProposalV4(a,{kind:'SELECTED',atMs:11,explicit:false}),/EXPLICIT/);assert.throws(()=>updateProposalV4(a,{kind:'SELECTED',atMs:9,explicit:true}),/ORDERED/);
 const b=updateProposalV4(a,{kind:'SELECTED',atMs:11,explicit:true}).state;assert.equal(b.choice,'SELECTED');assert.equal(b.associations.length,0);assert.equal(updateProposalV4(b,{kind:'SELECTED',atMs:12,explicit:true}).changed,false);
 assert.throws(()=>updateProposalV4(b,{kind:'FIT-ASSOCIATED',atMs:12,explicit:true,fitDigest:fit,overlapKm:0,routeKm:5}),/ASSOCIATION/);
 assert.throws(()=>updateProposalV4(b,{kind:'FIT-ASSOCIATED',atMs:12,explicit:true,fitDigest:fit,overlapKm:2,routeKm:6}),/DISTANCE/);
 const c=updateProposalV4(b,{kind:'FIT-ASSOCIATED',atMs:12,explicit:true,fitDigest:fit,overlapKm:2,routeKm:5}).state;assert.equal(c.associations.length,1);assert.equal(c.choice,'SELECTED');
 const d=updateProposalV4(c,{kind:'DISMISSED',atMs:13,explicit:true}).state;assert.equal(d.choice,'DISMISSED');assert.equal(d.associations.length,1);assert.equal(checkProposalV4(d),d);assert.equal(updateProposalV4(d,{kind:'FIT-ASSOCIATED',atMs:14,explicit:true,fitDigest:fit,overlapKm:2,routeKm:5}).changed,false);assert.throws(()=>updateProposalV4(d,{kind:'FIT-ASSOCIATED',atMs:14,explicit:true,fitDigest:fit,overlapKm:3,routeKm:5}),/CONFLICT/)
});
test('same circuit rotated, reversed or split at an interior start has one physical coverage signature',async()=>{
 const box=[48.98,.08,49.03,.13],nodes=[[49,.1],[49,.11],[49.01,.11],[49.01,.1]].map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:{}})),ways=nodes.map((n,i)=>({type:'way',id:i+10,nodes:[n.id,nodes[(i+1)%nodes.length].id],tags:{highway:'tertiary'}}));
 const pack=await makePackV4({dataset,snapshot,boxes:[box],nodes,ways,relations:[]},box,{id:'zone',source:'synthetic'}),{graph}=await rebuildV4FromPacks([pack]),h=await prepareRouteHistoryV4([pack]);
 const options={minKm:2,maxKm:6,targetKm:4},a=generateLoopsV4(graph,{root:1,...options}).candidates[0],b=generateLoopsV4(graph,{root:2,...options}).candidates[0],r={...a,edges:a.edges.slice().reverse().map(e=>({from:e.to,to:e.from,wayId:e.wayId}))};
 const split=splitSelectedAxisV4(graph,{from:1,to:2,wayId:10,fraction:.4,forward:true,reverse:true}),v=generateDepartureLoopsV4(split.graph,{departureNode:split.departureNode,...options}).candidates[0];
 const aId=await footprintIdV4(h.evaluateRoute(a).footprint);
 for(const x of [h.evaluateRoute(b),h.evaluateRoute(r),h.evaluateRoute(v,{projection:split.projection})])assert.equal(await footprintIdV4(x.footprint),aId)
});

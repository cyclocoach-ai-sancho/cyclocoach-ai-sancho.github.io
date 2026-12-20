import test from 'node:test';
import assert from 'node:assert/strict';
import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {analyze} from './cycle-catalog-v2.mjs';
import {distanceRequest,durationRequest,durationState} from './capacity-v1.mjs';
import {buildIndex,match} from '../../coach-route-road-review/view.mjs';
import {replay} from '../session/replay-v1.mjs';
import {makePackage,verifySession,normalize} from '../session/package.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
import {createEvidence} from '../session/passive-evidence-v1.mjs';
// Purely fictitious circular graph; no real road or GPS is claimed.
function fixture(km,step=100){const centre=forward(48.5,2),r=km*1000/(2*Math.PI),n=Math.ceil(km*1000/step),nodes=new Map(),edges=[];
 for(let i=0;i<n;i++){const angle=i/n*2*Math.PI;nodes.set(i+1,{...inverse(centre[0]+r*Math.cos(angle),centre[1]+r*Math.sin(angle)),ele:null});edges.push({from:i+1,to:(i+1)%n+1,wayId:1,elevationGain:null})}
 const pts=[...nodes.values(),nodes.get(1)];return {graph:{nodes,edges,routingAuthorized:false,routeGuidanceActive:false},item:{type:'trace',segments:[pts]}}}
for(const km of [90,120,150,180,200])test('synthetic '+km+' km cycle and complete directed route correspondence',async()=>{const {graph,item}=fixture(km);const r=analyze(graph,{minKm:km-2,maxKm:km+2,root:1});assert.equal(r.inRange,1);assert.ok(Math.abs(r.longest.distanceKm-km)<1);assert.equal(r.activationAuthorized,false);assert.equal(match(buildIndex(graph),item).continuous,true);if(km===150||km===200){const cacheRevision='cyclocoach-session-r27w-v1-1234567890abcdef',pack=await makePackage({item,source:'generated',mapDigest:KNOWN_ARCHIVE,cacheRevision});const v=await verifySession(pack,cacheRevision,{status:'VERIFIED',view:{knownArchive:true,directedEdges:graph.edges.length},graph});assert.ok(Math.abs(v.distanceM/1000-km)<1);assert.equal(v.closed,true);assert.equal(v.navigationAuthorized,false);const sim=replay(item,buildIndex(graph));assert.ok(sim.on/sim.samples>.99);assert.ok(sim.progressM>km*990);assert.equal(sim.activationAuthorized,false)}});
test('requests beyond pilot distance remain expressible, not silently truncated',()=>{assert.equal(distanceRequest({minKm:150,maxKm:250}).maxKm,250);assert.equal(distanceRequest({minKm:150,maxKm:250}).withinBenchmarkedEnvelope,false);assert.throws(()=>distanceRequest({minKm:150,maxKm:100}))});
test('long observation duration does not truncate at six hours; sleep remains unobserved',()=>{const plan=durationRequest({hours:10});assert.equal(plan.supportedInPilot,true);assert.equal(durationState(10*3600000,plan.limitMs).state,'OBSERVATION-POSSIBLE');const e=createEvidence(0);for(let t=1000;t<=10*3600000;t+=1000)e.tick(t,{gps:true,heartLinked:true,heartValid:true,cadenceLinked:true,cadenceValid:true});e.tick(10*3600000+60000,{});const r=e.snapshot();assert.equal(r.elapsedMs,36060000);assert.equal(r.unobservedMs,59000);assert.equal(r.activationAuthorized,false);assert.equal(durationState(plan.limitMs,plan.limitMs).state,'LIMITE-PILOTE')});

import {matchLong} from './road-match-v2.mjs';
test('dense 150 km standalone trace exceeds historic sample budget, streaming full continuity succeeds',()=>{const {graph,item}=fixture(150),pts=item.segments[0],dense=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];for(let j=0;j<35;j++){const f=j/35;dense.push({lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,ele:null})}}dense.push(pts.at(-1));const trace={type:'trace',segments:[dense]},index=buildIndex(graph);assert.equal(match(index,trace).limited,true);const a=matchLong(index,trace),b=matchLong(index,trace);assert.equal(a.continuous,true);assert.ok(a.samples>40000);assert.deepEqual(a,b);assert.equal(a.activationAuthorized,false);dense[dense.length-2]={lat:49.9,lon:2,ele:null};assert.equal(matchLong(index,trace).continuous,false)});

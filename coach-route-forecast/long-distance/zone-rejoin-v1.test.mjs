import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePair,rejoinPair,rejoinPairSide} from './zone-rejoin-v1.mjs';
import {sealPack} from '../../coach-route-choice/legacy/package.mjs';
import {PROFILE} from '../../coach-route-choice/legacy/policy.mjs';
import {revisionKey} from './map-catalog-v1.mjs';
const a=[48.999,0,49.01,.006],b=[48.999,.004,49.01,.012],p={lat:49,lon:.005,ele:null};
const w0={schema:'CCAI-zone-window-v1',index:0,originalDigest:'a'.repeat(64),reason:'DEPART',firstOrdinal:0,lastOrdinal:5,first:{lat:49,lon:.001,ele:null},last:p,bbox:a};
const w1={...w0,index:1,reason:'CONTINUITE-TECHNIQUE',firstOrdinal:5,lastOrdinal:10,first:p,last:{lat:49,lon:.01,ele:null},bbox:b};
const n=(id,lon,lat=49)=>({type:'node',id,lat,lon,tags:{}}),way=(id,nodes,tags={})=>({type:'way',id,nodes,tags:{highway:'residential',surface:'asphalt',oneway:'yes',...tags}});
const elements=[n(1,.001),n(2,.003),n(3,.0045),n(4,.0055),n(5,.008),n(6,.01),way(11,[1,2]),way(12,[2,3]),way(13,[3,4]),way(14,[4,5]),way(15,[5,6])];
const body=(id,bbox,els=elements,snapshot='2026-12-01T00:00:00Z')=>({schema:'cyclocoach-map-pack-v1',profile:PROFILE,id,dataset:'fixture',snapshot,source:'fictional',bbox,elements:els,elevations:[]});
async function provider(left=body('left',a),right=body('right',b)){const raws=[await sealPack(left),await sealPack(right)];return {state:{key:await revisionKey(left),generation:2},forWindow:async function*(w){yield raws[w.index]}}}
const request={incomingEdge:{from:1,to:2,wayId:11},currentOrdinal:2,targets:[{ordinal:8,outgoingEdge:{from:5,to:6,wayId:15}}],maxDistanceM:2000};
test('offline downstream exact directed seam transition, outgoing trace edge checked, no activation',async()=>{
 const cap=await preparePair(w0,w1,await provider());assert.equal(cap.sharedDirectedEdges,1);const r=rejoinPair(cap,request);assert.equal(r.reason,'RACCORDEMENT-CANDIDAT');assert.deepEqual(r.route.edges.map(e=>e.wayId),[12,13,14]);assert.deepEqual(r.route.edges.map(e=>e.transition),[false,true,false]);assert.equal(r.route.rejoinOrdinal,8);assert.ok(r.route.distanceM>300&&r.route.distanceM<500);assert.equal(r.navigationAuthorized,false);assert.equal(r.gpsAssociationProven,false);
 assert.equal(rejoinPair(cap,{...request,incomingEdge:{from:2,to:1,wayId:11}}).reason,'DEPART-NON-CORROBORE');assert.equal(rejoinPair(cap,{...request,targets:[{ordinal:4,outgoingEdge:{from:5,to:6,wayId:15}}]}).reason,'AUCUNE-REPRISE-AVAL');assert.equal(rejoinPair(cap,{...request,maxExpanded:1}).reason,'LIMITE-CALCUL');assert.equal(rejoinPair(cap,{...request,maxDistanceM:10}).route,null);assert.throws(()=>rejoinPair({...cap},request),/GRAPHE/);
});
test('uncovered zone, explicit break, conflicting same-id map data and mixed revisions refused',async()=>{
 await assert.rejects(preparePair(w0,{...w1,reason:'SEGMENT-EXPLICITE'},await provider()),/RUPTURE/);
 await assert.rejects(preparePair(w0,w1,await provider(body('left',a),body('right',[49,0.004,49.01,.012]))),/NON-COUVERTE/);
 await assert.rejects(preparePair(w0,w1,await provider(body('left',a),body('right',b,elements,'2026-12-02T00:00:00Z'))),/REVISION/);
 const changed=elements.map(e=>e.type==='node'&&e.id===4?{...e,lon:.0056}:e);await assert.rejects(preparePair(w0,w1,await provider(body('left',a),body('right',b,changed))),/conflicting/);
 await assert.rejects(preparePair(w0,w1,await provider(),{maxPairBytes:50}),/BUDGET/);
});
test('known restricted way in either zone or unpaved seam cannot be crossed',async()=>{
 const relation={type:'relation',id:100,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:12,role:'from'},{type:'node',ref:3,role:'via'},{type:'way',ref:13,role:'to'}]};
 await assert.rejects(preparePair(w0,w1,await provider(body('left',a),body('right',b,[...elements,relation]))),/SANS-TRANSITION/);
 const gravel=elements.map(e=>e.type==='way'&&e.id===13?{...e,tags:{...e.tags,surface:'gravel'}}:e);await assert.rejects(preparePair(w0,w1,await provider(body('left',a,gravel),body('right',b,gravel))),/SANS-TRANSITION/);
});
test('outgoing trace edge forbidden by conservative filter and reverse edge refused',async()=>{
 const bad=elements.map(e=>e.type==='way'&&e.id===15?{...e,tags:{...e.tags,bicycle:'no'}}:e);const cap=await preparePair(w0,w1,await provider(body('left',a,bad),body('right',b,bad)));assert.equal(rejoinPair(cap,request).reason,'AUCUNE-REPRISE-AVAL');
});

test('last window local candidate, exact entry and exit, no cross-side transition',async()=>{
 const cap=await preparePair(w0,w1,await provider());const r=rejoinPairSide(cap,1,{incomingEdge:{from:3,to:4,wayId:13},currentOrdinal:5,targets:[{ordinal:8,outgoingEdge:{from:5,to:6,wayId:15}}],maxDistanceM:2000});assert.equal(r.reason,'RACCORDEMENT-CANDIDAT');assert.deepEqual(r.route.edges.map(e=>e.wayId),[14]);assert.equal(r.route.edges[0].window,1);assert.equal(r.route.edges[0].transition,false);assert.equal(r.navigationAuthorized,false);
 assert.equal(rejoinPairSide(cap,1,{incomingEdge:{from:1,to:2,wayId:11},currentOrdinal:5,targets:[{ordinal:8,outgoingEdge:{from:5,to:6,wayId:15}}]}).reason,'DEPART-NON-CORROBORE');
});
test('single window retains exclusion of known restricted ways and missing coverage',async()=>{
 const {prepareSingleWindow,rejoinSingle}=await import('./zone-single-v1.mjs'),bbox=[48.999,0,49.01,.012],w={...w0,bbox,lastOrdinal:10,pointCount:11,distanceM:800};
 const relation={type:'relation',id:100,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:12,role:'from'},{type:'node',ref:3,role:'via'},{type:'way',ref:13,role:'to'}]},p=body('single',bbox,[...elements,relation]),raw=await sealPack(p),provider={state:{key:await revisionKey(p),generation:1},forWindow:async function*(){yield raw}};
 const cap=await prepareSingleWindow(w,provider);assert.equal(rejoinSingle(cap,request).route,null);
 await assert.rejects(prepareSingleWindow(w,{...provider,forWindow:async function*(){}}),/NON-COUVERTE/);
});

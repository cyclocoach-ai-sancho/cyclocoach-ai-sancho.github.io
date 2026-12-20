import test from 'node:test';
import assert from 'node:assert/strict';
import {partition} from './stages-v1.mjs';
import {planWindows,reviewWindows,coversBox} from './zone-windows-v1.mjs';
import {sealPack} from '../../coach-route-choice/legacy/package.mjs';
import {PROFILE} from '../../coach-route-choice/legacy/policy.mjs';
const digest='a'.repeat(64),array=async stream=>{const out=[];for await(const x of stream)out.push(x);return out};
const events=Array.from({length:9},(_,i)=>({lat:49+0.001*i,lon:0.1,ele:null,segmentStart:i===0}));
const plan=(pts=events,options={})=>planWindows(partition(pts,{originalDigest:digest,maxPoints:20}),{targetM:500,marginM:100,...options});
const box=[48.9,0,49.1,0.2];
const body=(id,bbox=box,snapshot='2026-12-01T00:00:00Z')=>({schema:'cyclocoach-map-pack-v1',profile:PROFILE,id,dataset:'fixture',snapshot,source:'fictional',bbox,elements:[...events.map((p,i)=>({type:'node',id:i+1,lat:p.lat,lon:p.lon,tags:{}})),{type:'way',id:100,nodes:events.map((_,i)=>i+1),tags:{highway:'residential',surface:'asphalt'}}],elevations:[]});
test('exact advertised coverage: joint border, gap and hole refused',()=>{
 assert.ok(coversBox(box,[[48.9,0,49.1,0.1],[48.9,0.1,49.1,0.2]]));assert.ok(!coversBox(box,[[48.9,0,49.1,0.0999],[48.9,0.1,49.1,0.2]]));assert.ok(!coversBox(box,[[48.9,0,49,0.2],[49,0,49.1,0.1]]));
});
test('multi-window complete trace, shared point, no duplicated distance, no total distance limit',async()=>{
 const pts=Array.from({length:11500},(_,i)=>({lat:49+0.001*(i%1000<=500?i%1000:1000-i%1000),lon:0.1,ele:null,segmentStart:i===0}));
 let previous=null,count=0,distance=0;
 for await(const w of planWindows(partition(pts,{originalDigest:digest,maxPoints:2000}))){if(previous){assert.equal(previous.lastOrdinal,w.firstOrdinal);assert.deepEqual(previous.last,w.first)}previous=w;count++;distance+=w.distanceM;assert.ok(w.pointCount<=4000&&w.distanceM<=12000.00001);assert.equal(w.navigationAuthorized,false)}
 assert.ok(count>100&&distance>1200000);assert.equal(previous.lastOrdinal,pts.length-1);
});
test('bounded window review, genuine shared directed edge references, no active navigation',async()=>{
 const raw=await sealPack(body('fixture-a'));const out=await array(reviewWindows(plan(),async function*(){yield raw}));assert.equal(out.length,2);assert.ok(out.every(w=>w.advertisedBoxCovered&&w.status==='EMPRISE-COUVERTE'&&w.directedEdges>0&&!w.offlineGuidanceReady));assert.equal(out[1].seam.status,'CANDIDATS-COMMUNS');assert.ok(out[1].seam.sharedDirectedEdges>0);
});
test('missing packs, incompatible revisions, budget refusal, explicit break never joined',async()=>{
 const raw=await sealPack(body('fixture-a')),other=await sealPack(body('fixture-b',box,'2026-12-02T00:00:00Z'));
 const missing=await array(reviewWindows(plan(),async function*(w){if(w.index===0)yield raw}));assert.equal(missing[1].status,'CARTE-ABSENTE');assert.equal(missing[1].seam.status,'NON-VERIFIEE');
 const mismatch=await array(reviewWindows(plan(),async function*(w){yield w.index===0?raw:other}));assert.equal(mismatch[1].seam.status,'VERSIONS-DIFFERENTES');
 const limited=await array(reviewWindows(plan(),async function*(){yield raw},{maxWindowBytes:10}));assert.ok(limited.every(w=>w.status==='REVIEW-PAQUETS'&&!w.advertisedBoxCovered));
 const pts=events.map((p,i)=>({...p,segmentStart:i===0||i===4}));const broken=await array(reviewWindows(plan(pts),async function*(){yield raw}));assert.ok(broken.some(w=>w.seam.status==='RUPTURE-EXPLICITE'));assert.ok(broken.every(w=>!w.activationAuthorized));
});
test('corrupt local pack and partial advertised geometry are not ready',async()=>{
 const raw=await sealPack(body('fixture-a')),bad=raw.replace('asphalt','concrete'),partial=await sealPack(body('fixture-b',[48.99,0.0999,49.02,0.1001]));
 const a=await array(reviewWindows(plan(),async function*(){yield bad}));assert.ok(a.every(w=>w.status==='REVIEW-PAQUETS'));
 const b=await array(reviewWindows(plan(),async function*(){yield partial}));assert.ok(b.every(w=>w.status==='COUVERTURE-PARTIELLE'));
});

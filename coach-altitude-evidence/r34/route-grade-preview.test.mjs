import test from 'node:test';import assert from 'node:assert/strict';
import {prepareRoutePreview,previewForPosition} from './route-grade-preview.mjs';
import {coarseBand,createCoarseDiagnostic,liveSourcePolicy} from './coarse-grade.mjs';
import {point,gpx,makeTiff,makeManifest} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {prepareGeoTiffTerrain} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
const route=()=>({type:'trace',segments:[[point(700000,6600000,100),point(700060,6600000,100),point(700100,6600000,102.2),point(700200,6600000,102.2)]]});
const options={mode:'TRAINING-IMPORTED',explicit:true,routeId:'fixture',revision:'1'};
const pos=(p,l,u,extra={})=>({routeId:p.routeId,revision:p.revision,identity:p.identity,lowerM:l,upperM:u,onRoute:true,forward:true,fresh:true,unique:true,...extra});
async function rampTerrain(gap=false){const raws=new Map([['a.tif',makeTiff({fn:x=>gap&&x>=700060&&x<=700105?-9999:100+Math.max(0,Math.min(x-700060,40))*.055})]]),{manifest,sha}=await makeManifest(raws);return prepareGeoTiffTerrain(manifest,id=>raws.get(id),{explicit:true,expectedManifestSha:sha})}
test('short ramp can be previewed BEFORE transition, not applied as current grade',async()=>{
 const p=await prepareRoutePreview({...options,mode:'TRAINING-GENERATED',generated:route(),terrain:await rampTerrain(),explicitTerrain:true});
 const r=previewForPosition(p,pos(p,30,31),{lookaheadM:50});assert.equal(r.status,'UPCOMING-DESCRIPTIVE');assert.equal(r.currentBand,1);assert.equal(r.upcomingBand,4);assert.ok(Math.abs(r.transitionM-60)<.01);assert.equal(r.cadenceTarget,null);assert.equal(r.voiceAllowed,false);
 assert.equal(previewForPosition(p,pos(p,30,31,{onRoute:false})).status,'POSITION-UNCERTAIN');assert.equal(previewForPosition(p,pos(p,30,31,{identity:'x'})).status,'POSITION-UNCERTAIN');assert.equal(previewForPosition(p,pos(p,30,31,{forward:false})).currentBand,null);assert.equal(previewForPosition(p,pos(p,59,61)).currentBand,null);
});
test('unknown segment cannot preview through gap, generated route with no MNT stays unknown, FREE-GPS forbidden',async()=>{
 const p=await prepareRoutePreview({...options,mode:'TRAINING-GENERATED',generated:route(),terrain:await rampTerrain(true),explicitTerrain:true});
 assert.notEqual(previewForPosition(p,pos(p,30,31),{lookaheadM:100}).status,'UPCOMING-DESCRIPTIVE');
 const gen=await prepareRoutePreview({...options,mode:'TRAINING-GENERATED',generated:route()});assert.equal(gen.source,'NO-ALTITUDE');assert.ok(gen.blocks.every(b=>b.band===null));
 await assert.rejects(prepareRoutePreview({...options,mode:'FREE-GPS',generated:route()}),/CONSENTEMENT/);
});
test('generated candidate takes exact prepared terrain alternative, unqualified and original untouched',async()=>{
 const raws=new Map([['a.tif',makeTiff({fn:x=>100+(x-700000)*.055})]]),{manifest,sha}=await makeManifest(raws),terrain=await prepareGeoTiffTerrain(manifest,id=>raws.get(id),{explicit:true,expectedManifestSha:sha});
 const item=route(),before=JSON.stringify(item),p=await prepareRoutePreview({...options,mode:'TRAINING-GENERATED',generated:item,terrain,explicitTerrain:true});
 assert.equal(JSON.stringify(item),before);assert.equal(p.source,'MNT-CANDIDATE');assert.ok(p.blocks.some(x=>x.band===4));assert.equal(p.previewQualified,false);assert.equal(p.cadenceTarget,null);
});
test('coarse grouping ignores inner ascent thresholds, distinguishes ±1 boundary from strict 0, uncertainty silences',()=>{
 assert.equal(coarseBand({grade:5,lower:2,upper:9}).state,'MONTEE');assert.equal(coarseBand({grade:0,lower:-.8,upper:.8}).state,'PLAT-OU-QUASI-PLAT');
 assert.equal(coarseBand({grade:-4,lower:-5,upper:-2}).state,'DESCENTE');assert.equal(coarseBand({grade:1,lower:1,upper:1.5}).state,null);assert.equal(coarseBand({grade:null,lower:null,upper:null}).state,null);
});
test('confirmation, break, source change, stale or uncertain values never keep old state; FREE-GPS no target',()=>{
 const s=createCoarseDiagnostic(),o={grade:5,lower:3,upper:7,windowM:100,stepM:20,continuous:true,source:'GPS-ALTITUDE-INDICATIVE'};
 assert.equal(s.accept(o).state,null);assert.equal(s.accept(o).state,'MONTEE');assert.equal(s.accept({...o,lower:0}).state,null);assert.equal(s.accept(o).state,null);
 assert.equal(s.accept({...o,source:'REPLAY-SYNTHETIC'}).state,null);assert.equal(s.accept({...o,continuous:false}).state,null);assert.equal(s.accept({...o,source:'DURA-BARO-LIVE'}).state,null);assert.equal(liveSourcePolicy('FREE-GPS').cadenceTarget,null);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {prepareTerrainGrid,sampleTerrainXY,buildTerrainOverlay} from './terrain-grid.mjs';
import {analyzeRouteAltitudeV3,reviewRouteUseV3,reviewCombinedTrainingV3} from './route-altimetry.mjs';
const d={sourceId:'synthetic-grid',revision:'r1',horizontalCrs:'EPSG:2154',verticalDatum:'SYNTHETIC-DATUM'};
const point=(x,ele=null)=>({...inverse(x,6600000),ele}),item=(a=null,b=null)=>({type:'trace',segments:[[point(700000,a),point(700200,b)]]});
const tile=(fn,id='a',patch={})=>({schema:'CCAI-terrain-grid-v1',id,...d,x0:699950,y0:6599950,cellM:5,width:61,height:21,values:Array.from({length:61*21},(_,i)=>fn(699950+i%61*5,6599950+Math.floor(i/61)*5)),...patch});
async function fixture(tiles){
 const raws=new Map(tiles.map(t=>[t.id,JSON.stringify(t)])),manifest=JSON.stringify({schema:'CCAI-terrain-grid-set-v1',...d,tiles:await Promise.all([...raws].map(async([id,raw])=>({id,sha256:await digestText(raw)})))}),sha=await digestText(manifest);
 return {manifest,sha,raws,open:(options={},provider=id=>raws.get(id))=>prepareTerrainGrid(manifest,provider,{explicit:true,expectedManifestSha:sha,...options})}
}
const ramp=x=>100+(x-700000)*.015, near=(v,n,tol=.001)=>assert.ok(Math.abs(v-n)<tol,`${v} != ${n}`);
test('pinned manifest, tile bytes, declared datum, explicit consent and opaque prepared object',async()=>{
 const f=await fixture([tile(ramp)]),g=await f.open();assert.equal(g.sourceAuthenticityProven,false);near(sampleTerrainXY(g,700025,6600002).altitudeM,100.375);assert.equal(sampleTerrainXY(g,699000,6600000).altitudeM,null);
 await assert.rejects(f.open({explicit:false}),/CONSENTEMENT/);await assert.rejects(f.open({expectedManifestSha:'0'.repeat(64)}),/MANIFESTE-EMPREINTE/);await assert.rejects(f.open({},id=>f.raws.get(id)+' '),/TILE-EMPREINTE/);
 await assert.rejects((await fixture([tile(ramp,'a',{verticalDatum:'other'})])).open(),/REVISION-MIXTE/);
 await assert.rejects((await fixture([tile(ramp,'a',{values:[100]})])).open(),/VALEURS/);assert.throws(()=>sampleTerrainXY({...g},700025,6600000),/NON-VERIFIE/);
});
test('overlap conflict and interior NoData are never extrapolated or bridged',async()=>{
 const overlap=await (await fixture([tile(ramp),tile(x=>ramp(x)+1,'b')])).open();assert.equal(sampleTerrainXY(overlap,700025,6600000).status,'CONFLICT');
 const g=await (await fixture([tile(x=>Math.abs(x-700100)<=5?null:ramp(x))])).open();
 assert.equal(sampleTerrainXY(g,700000,6600000).status,'CANDIDATE');assert.equal(sampleTerrainXY(g,700200,6600000).status,'CANDIDATE');
 const r=buildTerrainOverlay(g,item(),{explicit:true});assert.equal(r.maskedEdges,1);assert.equal(r.knownPoints,0);assert.equal(r.denseKnownPoints,0);
 const p=analyzeRouteAltitudeV3(item(),{source:'imported',terrain:g,explicitTerrain:true});assert.equal(p.profile.status,'PROFILE-ABSENT');assert.equal(p.localTerrainUsed,false);assert.equal(p.profile.ascentM,null);
});
test('dense local candidate preserves intermediate hill and original immutable trace',async()=>{
 const g=await (await fixture([tile(x=>100+Math.max(0,5-Math.abs(x-700100)*.05))])).open(),i=item(),before=JSON.stringify(i);
 const p=analyzeRouteAltitudeV3(i,{source:'imported',terrain:g,explicitTerrain:true});assert.equal(JSON.stringify(i),before);assert.equal(p.original.status,'PROFILE-ABSENT');assert.equal(p.profile.source,'LOCAL-TERRAIN-GRID-CANDIDATE');assert.equal(p.localTerrainUsed,true);assert.ok(p.localTerrain.densePoints>2);near(p.profile.observedAscentM,5,.13);near(p.profile.observedDescentM,5,.13);assert.equal(p.roadElevationProven,false);
 const complete=analyzeRouteAltitudeV3(item(100,103),{source:'imported',terrain:g,explicitTerrain:true});assert.equal(complete.localTerrainUsed,false);assert.equal(complete.profile.source,'GPX-ORIGINAL');near(complete.profile.ascentM,3);
 assert.throws(()=>analyzeRouteAltitudeV3(i,{source:'imported',terrain:g}),/CONSENTEMENT/);
});
test('same workout criteria for generated and imported profiles, no forced winner or missing-data match',async()=>{
 const g=await (await fixture([tile(ramp)])).open(),workout={source:'COACH-PLAN',id:'w',revision:'r1',objective:'synthetic',referenceSpeedKmh:20,criteria:[{metric:'distanceM',min:100,max:300},{metric:'estimatedMinutes',min:.1,max:3},{metric:'ascentM',min:2,max:4},{metric:'bandFraction',bands:[2],min:.8,max:1}]};
 const a={id:'a',source:'imported',item:item()},b={id:'b',source:'generated',item:item()},options={workout,terrain:g,explicitTerrain:true};
 const p=reviewRouteUseV3('TRAINING-IMPORTED',{...options,candidates:[a]});assert.equal(p.selectedId,'a');assert.equal(p.rows[0].profile.source,'LOCAL-TERRAIN-GRID-CANDIDATE');assert.equal(p.trainingValidated,false);
 const generated=reviewRouteUseV3('TRAINING-GENERATED',{...options,candidates:[b]});assert.equal(generated.selectedId,'b');
 const tie=reviewCombinedTrainingV3({...options,candidates:[a,b]});assert.equal(tie.selectedId,null);assert.equal(tie.trainingAssessment,'TIE-REVIEW');
 const missing=reviewRouteUseV3('TRAINING-IMPORTED',{workout,candidates:[a]});assert.equal(missing.selectedId,null);assert.equal(missing.rows[0].status,'A-COMPLETER');
 const free=reviewRouteUseV3('FREE-GPX',{terrain:g,explicitTerrain:true,candidates:[a]});assert.equal(free.trainingAssessment,'NOT-APPLICABLE');assert.equal(free.rows[0].localTerrainUsed,true);
});

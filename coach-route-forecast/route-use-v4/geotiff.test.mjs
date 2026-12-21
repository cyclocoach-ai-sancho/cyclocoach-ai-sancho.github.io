import test from 'node:test';import assert from 'node:assert/strict';
import {prepareGeoTiffTerrain,sampleGeoTiffXY} from './geotiff.mjs';
import {buildGeoTiffOverlay} from './geotiff-overlay.mjs';
import {analyzeRouteAltitudeV4,reviewRouteUseV4} from './route-altimetry.mjs';
import {prepareGeneratedRoute,reviewFourConfigurations} from './four-configurations.mjs';
import {makeTiff,makeManifest,route,plan,point} from './fixtures.mjs';
import {beginJournal,appendJournal,normalizeSample,verifyJournal} from '../../native-activity/r32r/journal.mjs';
const near=(a,b,tol=1e-4)=>assert.ok(Math.abs(a-b)<=tol,JSON.stringify({a,b}));
async function fixture(raws=new Map([['a.tif',makeTiff()]]),overrides={}){
 const {manifest,sha}=await makeManifest(raws,overrides);return {manifest,sha,raws,open:(options={},provider=id=>raws.get(id))=>prepareGeoTiffTerrain(manifest,provider,{explicit:true,expectedManifestSha:sha,...options})}
}
test('exact manifest and copied binary, endian, PixelIsArea centre, north-down rows and four-centre interpolation',async()=>{
 for(const le of [true,false]){
  const raw=makeTiff({le,fn:(x,y)=>100+(x-700000)*.02+(y-6600000)*.04}),f=await fixture(new Map([['a.tif',raw]])),terrain=await f.open();
  assert.equal(terrain.cells,61*21);near(sampleGeoTiffXY(terrain,700012.5,6600002.5).altitudeM,100.35,1e-5);near(sampleGeoTiffXY(terrain,700000,6600000).altitudeM,100);
  assert.equal(sampleGeoTiffXY(terrain,699949,6600000).altitudeM,null);raw.fill(0);near(sampleGeoTiffXY(terrain,700000,6600000).altitudeM,100);assert.equal(terrain.verticalDatumVerified,false);
  assert.throws(()=>sampleGeoTiffXY({...terrain},700000,6600000),/NON-VERIFIE/)
 }
});
test('refuse digest, missing consent, unverified datum, malformed strip and alternate projection',async()=>{
 const good=await fixture();await assert.rejects(good.open({expectedManifestSha:'0'.repeat(64)}),/MANIFESTE-EMPREINTE/);await assert.rejects(good.open({explicit:false}),/CONSENTEMENT/);
 await assert.rejects(good.open({},()=>makeTiff({fn:()=>200})),/TIFF-EMPREINTE/);
 for(const [patch,re] of [[{259:[3,[5]]},/ENCODAGE/],[{274:[3,[2]]},/ORIENTATION/],[{279:[4,[8]]},/STRIP/],[{34264:[12,Array(16).fill(0)]},/GEOMETRIE/],[{42113:[2,[48,0]]},/NODATA/]]){
  await assert.rejects((await fixture(new Map([['a.tif',makeTiff({patch})]]))).open(),re)
 }
 await assert.rejects((await fixture(new Map([['a.tif',makeTiff({params:[49,44,4,46.5,700000,6600000]})]]))).open(),/CRS-PARAMETRES/);
 await assert.rejects((await fixture(new Map([['a.tif',makeTiff()]]),{verticalDatum:'unknown'})).open(),/DATUM/);
 const cut=makeTiff().slice(0,-1);await assert.rejects((await fixture(new Map([['a.tif',cut]]))).open(),/STRIP/);
});
test('NoData and conflicting overlapping rasters mask edges; no interpolation through holes',async()=>{
 const gap=await (await fixture(new Map([['a.tif',makeTiff({fn:x=>Math.abs(x-700100)<=5?-9999:100})]]))).open();
 assert.equal(sampleGeoTiffXY(gap,700000,6600000).status,'CANDIDATE');assert.equal(sampleGeoTiffXY(gap,700100,6600000).status,'NO-DATA');
 const overlay=buildGeoTiffOverlay(gap,route(),{explicit:true});assert.equal(overlay.maskedEdges,1);assert.equal(overlay.denseKnownPoints,0);
 const p=analyzeRouteAltitudeV4(route(),{source:'imported',terrain:gap,explicitTerrain:true});assert.equal(p.profile.status,'PROFILE-ABSENT');assert.equal(p.profile.ascentM,null);
 const both=await (await fixture(new Map([['a.tif',makeTiff()],['b.tif',makeTiff({fn:()=>200})]]))).open();assert.equal(sampleGeoTiffXY(both,700050,6600000).status,'CONFLICT');
});
test('generated, free GPX profile, comparison and immutable declared altitude; missing source never flat',async()=>{
 const terrain=await (await fixture()).open(),item=route(),before=JSON.stringify(item);
 const p=analyzeRouteAltitudeV4(item,{source:'imported',terrain,explicitTerrain:true});assert.equal(p.profile.status,'PROFILE-COMPLETE');assert.equal(p.profile.source,'LOCAL-GEOTIFF-MNT-CANDIDATE');near(p.profile.ascentM,3);near(p.profile.bands[2].fraction,1);assert.equal(p.gradeQualified,false);assert.equal(JSON.stringify(item),before);
 const full=analyzeRouteAltitudeV4(route(700000,700200,100,104),{source:'imported',terrain,explicitTerrain:true});assert.equal(full.profile.source,'GPX-ORIGINAL');assert.equal(full.localTerrainUsed,false);
 const unknown=analyzeRouteAltitudeV4(item,{source:'imported'});assert.equal(unknown.profile.status,'PROFILE-ABSENT');assert.equal(unknown.profile.bands[8].fraction,1);
 const candidate=await prepareGeneratedRoute(item,{id:'gen',explicit:true});item.segments[0][0].lat=0;
 const r=await reviewFourConfigurations('TRAINING-GENERATED',{explicit:true,candidates:[candidate],workout:plan(),terrain,explicitTerrain:true});assert.equal(r.selectedId,'gen');assert.equal(r.trainingValidated,false);assert.equal(r.rows[0].routeIdentity.generatedDigest,candidate.generatedDigest);
 await assert.rejects(reviewFourConfigurations('TRAINING-GENERATED',{explicit:true,candidates:[{...candidate}],workout:plan(),terrain,explicitTerrain:true}),/NON-PREPARE/);
 const absent=await reviewFourConfigurations('TRAINING-GENERATED',{explicit:true,candidates:[candidate],workout:plan()});assert.equal(absent.selectedId,null);
});
test('all signed thresholds applied before rounding on binary MNT when sample values exact',async()=>{
 for(const [slope,band,sub] of [[-1,0,null],[-.5,1,'underOneNegativeM'],[0,1,'exactZeroM'],[.5,1,'underOnePositiveM'],[1,2,null],[3,3,null],[5,4,null],[7,5,null],[9,6,null],[11,7,null]]){
  // Use 100m-spaced exact samples and a linear binary ramp on a 25m grid;
  // values at centres are binary-exact for .5/1% on 100m blocks.
  const t=await (await fixture(new Map([['a.tif',makeTiff({fn:x=>100+(x-700000)*slope/100,width:13,height:5,cell:25,x0:699950,y0:6600050})]]))).open();
  const p=analyzeRouteAltitudeV4(route(700000,700200),{source:'generated',terrain:t,explicitTerrain:true}).profile;near(p.bands[band].fraction,1,1e-5);if(sub)near(p.neutral[sub],200,.001);assert.equal(p.gradeQualified,false)
 }
});
test('free GPS STOP and original journal not altered; local MNT is independent of observed altitude and no report replacement',async()=>{
 const terrain=await (await fixture()).open(),id='10000000-0000-4000-8000-000000000001',start=1800000000000;
 let {header,row}=await beginJournal(id,start,{provenance:'FIXTURE'});const rows=[row],events=Array.from({length:41},(_,k)=>{const p=point(700000+k*5),at=start+(k+1)*1000;return normalizeSample({at,position:{timestamp:at,coords:{latitude:p.lat,longitude:p.lon,accuracy:1,altitude:null,altitudeAccuracy:null,speed:5}},heart:null,cadence:null})});
 events.push({kind:'STOP',at:start+42000});const result=await appendJournal(header,events);header=result.header;rows.push(...result.rows);
 const store={read:async()=>verifyJournal(header,rows)},before=JSON.stringify({header,rows}),r=await reviewFourConfigurations('FREE-GPS',{explicit:true,activityId:id,store,terrain,explicitTerrain:true});
 assert.equal(r.sourceHead,header.head);assert.equal(r.native.candidateSlopeDistanceM,0);assert.equal(r.localTerrainProfile.localTerrainUsed,true);assert.equal(r.localTerrainProfile.mergedWithGpsAltitude,false);assert.equal(r.report.rubricCount,12);assert.equal(r.reportPreviewOnly,true);assert.equal(r.existingReportReplaced,false);assert.equal(JSON.stringify({header,rows}),before);
 const missing=await reviewFourConfigurations('FREE-GPS',{explicit:true});assert.equal(missing.status,'ACTIVITY-RECORDING-REQUIRED');
 await assert.rejects(reviewFourConfigurations('FREE-GPS',{explicit:true,activityId:id,store:{read:async()=>({...await verifyJournal(header,rows),verified:false})}}),/ACTIVITY-NOT-SAVED/)
});
test('150 km repeated synthetic geometry is a workload, not a product distance cap',async()=>{
 const terrain=await (await fixture()).open(),points=Array.from({length:751},(_,i)=>point(i%2?700200:700000)),r=analyzeRouteAltitudeV4({type:'trace',segments:[points]},{source:'generated',terrain,explicitTerrain:true});
 near(r.profile.distanceM,150000,.001);assert.equal(r.profile.status,'PROFILE-COMPLETE');near(r.profile.ascentM,1125,.001);near(r.profile.descentM,1125,.001);assert.ok(r.localTerrain.densePoints>30000&&r.localTerrain.samples<250000);assert.equal(r.gradeQualified,false)
});
test('separate tiles do not splice across missing centres, even when outer pixel footprints touch',async()=>{
 const a=makeTiff({fn:()=>100,width:21,x0:699950}),b=makeTiff({fn:()=>100,width:41,x0:700055});
 const t=await (await fixture(new Map([['a.tif',a],['b.tif',b]]))).open();
 assert.equal(sampleGeoTiffXY(t,700050,6600000).status,'CANDIDATE');assert.equal(sampleGeoTiffXY(t,700052.5,6600000).altitudeM,null);
 // A 5m sampling step alone can skip a sub-step gap. Force a midpoint query
 // by selecting an edge whose one interior sampling location hits the gap.
 const item={type:'trace',segments:[[point(700048),point(700057)]]},o=buildGeoTiffOverlay(t,item,{explicit:true});
 assert.equal(o.maskedEdges,1);assert.equal(o.denseKnownPoints,0);
});
test('actual grid-cell coverage detects a narrow NoData hole skipped by 5m relief samples; bounded refusal',async()=>{
 const raw=makeTiff({fn:x=>Math.abs(x-700002)<.01?-9999:100,width:61,height:5,cell:.5,x0:699995,y0:6600001});
 const t=await (await fixture(new Map([['a.tif',raw]]))).open();
 assert.equal(sampleGeoTiffXY(t,700000,6600000).status,'CANDIDATE');assert.equal(sampleGeoTiffXY(t,700005,6600000).status,'CANDIDATE');
 const i=route(700000,700010),r=buildGeoTiffOverlay(t,i,{explicit:true});assert.equal(r.maskedEdges,1);assert.equal(r.denseKnownPoints,0);assert.ok(r.coverageChecks>0);
 const b=buildGeoTiffOverlay(t,i,{explicit:true,maxCoverageChecks:1});assert.equal(b.status,'MNT-BUDGET-REVIEW');assert.equal(b.overlay,null)
});

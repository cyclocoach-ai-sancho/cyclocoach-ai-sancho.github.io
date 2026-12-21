// Isolated real Chromium DOMParser and crypto, offline after public module
// load, generated binary TIFF and GPX only; private R20D bytes never sent to CI.
import http from 'node:http';import path from 'node:path';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32Z synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,report;const outside=[];
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();context.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});await page.goto(origin);
 await page.evaluate(async()=>{
  const base='/coach-route-forecast/route-use-v4/',api=await import(base+'four-configurations.mjs'),geo=await import(base+'geotiff.mjs'),fx=await import(base+'fixtures.mjs'),journal=await import('/native-activity/r32r/journal.mjs');window.fixture={...api,...geo,...fx,...journal}
 });await context.setOffline(true);
 report=await page.evaluate(async()=>{
  const {prepareGeoTiffTerrain,makeTiff,makeManifest,route,gpx,point,plan,prepareImportedRoute,prepareGeneratedRoute,reviewFourConfigurations,beginJournal,appendJournal,normalizeSample,verifyJournal}=window.fixture;
  const ck=(b,m)=>{if(!b)throw Error(m)},checks=[],near=(a,b)=>Math.abs(a-b)<.001,hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
  const raws=new Map([['a.tif',makeTiff()]]),f=await makeManifest(raws),terrain=await prepareGeoTiffTerrain(f.manifest,id=>raws.get(id),{explicit:true,expectedManifestSha:f.sha}),options={explicit:true,terrain,explicitTerrain:true};
  const item=route(),raw=gpx([item]),rawHash=hex(await crypto.subtle.digest('SHA-256',raw));
  const free=await prepareImportedRoute(raw,{explicit:true,id:'free'});ck(free.originalSha256===rawHash,'bound original');
  const absent=await reviewFourConfigurations('FREE-GPX',{explicit:true,candidates:[free]});ck(absent.rows[0].profile.ascentM===null&&absent.rows[0].profile.bands[8].fraction===1,'missing not flat');
  const freeReview=await reviewFourConfigurations('FREE-GPX',{...options,candidates:[free]});ck(freeReview.trainingAssessment==='NOT-APPLICABLE'&&freeReview.rows[0].profile.source==='LOCAL-GEOTIFF-MNT-CANDIDATE'&&near(freeReview.rows[0].profile.ascentM,3)&&freeReview.rows[0].routeIdentity.originalSha256===rawHash,'free-GPX');checks.push('free-gpx-missing-and-recovered');
  const gen=await prepareGeneratedRoute(item,{explicit:true,id:'gen'}),generated=await reviewFourConfigurations('TRAINING-GENERATED',{...options,candidates:[gen],workout:plan()});
  ck(generated.selectedId==='gen'&&generated.trainingAssessment==='DESCRIPTIVE-MATCH'&&!generated.trainingValidated&&!generated.navigationAuthorized,'generated');checks.push('coach-generated-profile');
  const complete=await prepareImportedRoute(gpx([route(700000,700200,100,120)]),{explicit:true,id:'complete-wrong'}),chosen=await reviewFourConfigurations('TRAINING-IMPORTED',{...options,candidates:[free,complete],workout:plan()});
  ck(chosen.selectedId==='free'&&chosen.rows[1].profile.source==='GPX-ORIGINAL'&&chosen.rows[1].status==='HORS-OBJECTIF'&&!chosen.rows[1].localTerrainUsed,'imported selection');checks.push('coach-imported-profile-choice');
  const mixed=await reviewFourConfigurations('TRAINING-COMBINED-REVIEW',{...options,candidates:[gen,free],workout:plan()});ck(mixed.selectedId===null&&mixed.trainingAssessment==='TIE-REVIEW','no forced tie');
  const denied=await reviewFourConfigurations('TRAINING-IMPORTED',{explicit:true,candidates:[free],workout:plan()});ck(denied.selectedId===null,'unknown does not pass');checks.push('mixed-tie-and-incomplete-refusal');
  const multi=gpx([item,route(700000,700200,100,104)]),selection=await prepareImportedRoute(multi,{explicit:true,id:'multi'});ck(selection.status==='ITEM-SELECTION-REQUIRED'&&selection.choices.length===2,'item choice');const second=await prepareImportedRoute(multi,{explicit:true,id:'multi',itemIndex:1});const review=await reviewFourConfigurations('FREE-GPX',{...options,candidates:[second]});ck(review.rows[0].profile.source==='GPX-ORIGINAL'&&review.rows[0].routeIdentity.itemIndex===1,'selected exact item');
  ck(rawHash===hex(await crypto.subtle.digest('SHA-256',raw))&&!freeReview.originalModified,'preserve bytes');checks.push('multi-gpx-original-preserved');
  const gap=new Map([['a.tif',makeTiff({fn:x=>Math.abs(x-700100)<=5?-9999:100})]]),gm=await makeManifest(gap),g=await prepareGeoTiffTerrain(gm.manifest,id=>gap.get(id),{explicit:true,expectedManifestSha:gm.sha});
  const no=await reviewFourConfigurations('FREE-GPX',{...options,terrain:g,candidates:[free]});ck(no.rows[0].profile.ascentM===null&&no.rows[0].localTerrain.maskedEdges===1,'interior hole');checks.push('geotiff-nodata-not-bridged');
  const id='10000000-0000-4000-8000-000000000001',start=1800000000000;let {header,row}=await beginJournal(id,start,{provenance:'FIXTURE'});const rows=[row],events=Array.from({length:41},(_,k)=>{const p=point(700000+k*5),at=start+(k+1)*1000;return normalizeSample({at,position:{timestamp:at,coords:{latitude:p.lat,longitude:p.lon,accuracy:1,altitude:null,altitudeAccuracy:null,speed:5}},heart:null,cadence:null})});events.push({kind:'STOP',at:start+42000});
  const r=await appendJournal(header,events);header=r.header;rows.push(...r.rows);const store={read:async()=>verifyJournal(header,rows)},prior=JSON.stringify({header,rows}),gps=await reviewFourConfigurations('FREE-GPS',{...options,store,activityId:id});
  ck(gps.sourceHead===header.head&&gps.native.candidateSlopeDistanceM===0&&gps.localTerrainProfile.localTerrainUsed&&gps.localTerrainProfile.mergedWithGpsAltitude===false&&gps.report.rubricCount===12&&gps.reportPreviewOnly&&!gps.reportStored&&prior===JSON.stringify({header,rows}),'saved free-GPS');
  ck(!gps.gradeQualified&&!gps.trainingValidated&&!gps.activationAuthorized&&!navigator.onLine,'no activation');checks.push('free-gps-stopped-separate-preview');
  return {schema:'R32Z-synthetic-geotiff-four-configurations-v1',checks,offline:true,generated:generated.trainingAssessment,imported:chosen.trainingAssessment,freeGPX:freeReview.rows[0].profile.status,freeGPS:gps.status,reportRubrics:gps.report.rubricCount,physicalGradeQualified:false,androidValidated:false,realRasterInCI:false,activationAuthorized:false}
 });assert.ok(report.offline);assert.equal(outside.length,0);await context.close()
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
console.log(JSON.stringify({...report,externalRequests:outside.length}));

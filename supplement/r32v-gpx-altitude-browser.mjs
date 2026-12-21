// Real browser GPX parsing and offline local candidate terrain, synthetic data.
import http from 'node:http';import path from 'node:path';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32V synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,report;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  const {analyzeImportedGPX}=await import('/coach-route-forecast/route-use-v3/route-altimetry.mjs'),{prepareTerrainGrid}=await import('/coach-route-forecast/route-use-v3/terrain-grid.mjs'),{inverse}=await import('/coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs'),{digestText}=await import('/coach-route-choice/policy-v4/pack-v4.mjs');
  window.fixture={analyzeImportedGPX,prepareTerrainGrid,inverse,digestText}
 });await context.setOffline(true);
 report=await page.evaluate(async()=>{
  const {analyzeImportedGPX,prepareTerrainGrid,inverse,digestText}=window.fixture,ck=(b,m)=>{if(!b)throw Error(m)},enc=s=>new TextEncoder().encode(s),point=(x,z)=>{const p=inverse(x,6600000);return '<trkpt lat="'+p.lat+'" lon="'+p.lon+'">'+(z===null?'':'<ele>'+z+'</ele>')+'</trkpt>'},track=(a,b)=>'<trk><trkseg>'+point(700000,a)+point(700200,b)+'</trkseg></trk>',wrap=s=>'<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">'+s+'</gpx>';
  const d={sourceId:'synthetic-grid',revision:'r1',horizontalCrs:'EPSG:2154',verticalDatum:'SYNTHETIC-DATUM'};
  async function prepared(gap){const tile=JSON.stringify({schema:'CCAI-terrain-grid-v1',id:'a',...d,x0:699950,y0:6599950,cellM:5,width:61,height:21,values:Array.from({length:61*21},(_,i)=>{const x=699950+i%61*5;return gap&&Math.abs(x-700100)<=5?null:100+(x-700000)*.015})});const m=JSON.stringify({schema:'CCAI-terrain-grid-set-v1',...d,tiles:[{id:'a',sha256:await digestText(tile)}]});return prepareTerrainGrid(m,()=>tile,{explicit:true,expectedManifestSha:await digestText(m)})}
  const good=await prepared(false),gap=await prepared(true),plain=wrap(track(null,null)),raw=enc(plain),hash=await digestText(plain);
  const a=await analyzeImportedGPX(raw,{explicit:true});ck(a.status==='PROFILE-ABSENT'&&a.originalSha256===hash&&a.profile.ascentM===null,'original without altitude');
  const b=await analyzeImportedGPX(raw,{explicit:true,terrain:good,explicitTerrain:true});ck(b.status==='PROFILE-COMPLETE'&&b.localTerrainUsed&&b.originalSha256===hash&&b.profile.source==='LOCAL-TERRAIN-GRID-CANDIDATE'&&Math.abs(b.profile.ascentM-3)<.001,'local supplement');
  ck(new TextDecoder().decode(raw)===plain&&!b.originalModified&&!b.gradeQualified,'original preserved');
  const c=await analyzeImportedGPX(enc(wrap(track(100,103))),{explicit:true,terrain:good,explicitTerrain:true});ck(c.status==='PROFILE-COMPLETE'&&!c.localTerrainUsed&&c.profile.source==='GPX-ORIGINAL','original complete');
  const g=await analyzeImportedGPX(raw,{explicit:true,terrain:gap,explicitTerrain:true});ck(g.status==='PROFILE-ABSENT'&&g.profile.ascentM===null&&!g.localTerrainUsed,'interior gap');
  const multi=enc(wrap(track(null,null)+track(100,103))),choices=await analyzeImportedGPX(multi,{explicit:true});ck(choices.status==='ITEM-SELECTION-REQUIRED'&&choices.choices.length===2,'explicit choice');
  const chosen=await analyzeImportedGPX(multi,{explicit:true,itemIndex:1});ck(chosen.itemIndex===1&&chosen.profile.source==='GPX-ORIGINAL'&&chosen.status==='PROFILE-COMPLETE','chosen item');
  let refused=0;for(const xml of ['<gpx>', '<!DOCTYPE gpx>'+plain]){try{await analyzeImportedGPX(enc(xml),{explicit:true})}catch{refused++}}ck(refused===2,'invalid XML and DTD');
  ck(!navigator.onLine,'offline');return {schema:'R32V-GPX-browser-v1',offline:true,originalHashPreserved:true,originalProfile:c.status,missingProfile:a.status,terrainProfile:b.status,terrainGap:g.status,densePoints:b.localTerrain.densePoints,multiSelection:true,invalidXmlRefused:refused,syntheticTerrain:true,physicalGpsValidated:false,gradeQualified:false}
 });assert.ok(report.offline);await context.close()
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
console.log(JSON.stringify(report));

// Browser IndexedDB replay of synthetic reports and original FIT link only.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32W synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,temp=await mkdtemp(path.join(tmpdir(),'r32w-chromium-'));let context,report;
async function launch(){
 context=await chromium.launchPersistentContext(temp,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  const {createNativeActivityFixture}=await import('/native-activity/r32r/store.mjs'),{createCoachReportFixture}=await import('/native-activity/r32w/report-store.mjs'),{inspectFitOriginal}=await import('/native-activity/r32w/fit-reconciliation.mjs'),{fitFixture,sampleEvents,START,ID,OTHER}=await import('/native-activity/r32w/fixtures.mjs');
  const nativeName='ccai-native-activities-r32r-test-r32w',reportName='ccai-native-report-r32w-test-browser',nativeStore=createNativeActivityFixture({dbName:nativeName,explicit:true}),store=createCoachReportFixture({nativeStore,dbName:reportName,explicit:true});
  const ck=(b,m)=>{if(!b)throw Error(m)};
  async function begin(id,start,n=180){let x=await nativeStore.start({at:start,id});const events=sampleEvents({start,n});for(let i=0;i<events.length;i+=60)x=await nativeStore.append(id,{expectedHead:x.header.head,events:events.slice(i,i+60)});return x.header}
  window.fixture={nativeName,reportName,nativeStore,store,inspectFitOriginal,fitFixture,START,ID,OTHER,ck,begin}
 });return page
}
try{
 let page=await launch();await context.setOffline(true);
 const first=await page.evaluate(async()=>{
  const {nativeStore,store,inspectFitOriginal,fitFixture,START,ID,OTHER,ck,begin}=window.fixture;
  const h=await begin(ID,START),a=await store.finish(ID,{at:START+181000,expectedHead:h.head});ck(a.verified&&a.report.rubricCount===12&&a.report.fitAssociation===null,'automatic report');
  const original=await nativeStore.read(ID),raw=fitFixture(),f=await inspectFitOriginal(raw,{explicit:true});
  const b=await store.save(ID,{explicit:true,fitBytes:raw,confirmFitSha:f.sha256});ck(b.verified&&b.report.logicalActivityCount===1&&b.report.fitAssociation.fitSha256===f.sha256,'associate original');
  const c=await store.save(ID,{explicit:true,fitBytes:raw,confirmFitSha:f.sha256});ck(c.report.sourceHead===b.report.sourceHead&&c.fitBytes.every((v,i)=>v===raw[i]),'idempotent import');
  let refused=false;try{await store.save(ID,{explicit:true,fitBytes:fitFixture({hr:131}),confirmFitSha:f.sha256})}catch(e){refused=e.message==='FIT-ALTERNATIVE-REVIEW'}ck(refused,'alternative not replaced');
  const after=await nativeStore.read(ID);ck(after.header.head===original.header.head&&JSON.stringify(after.analysis)===JSON.stringify(original.analysis),'initial analysis unchanged');
  const pending=await begin(OTHER,START+86400000,20);await nativeStore.finish(OTHER,{at:START+86421000,expectedHead:pending.head});ck(await store.read(OTHER)===null,'missing derived report');
  ck((await nativeStore.list()).length===2,'native count unchanged');return {head:after.header.head,fitSha:f.sha256,fitBytes:raw.length,rubrics:b.report.rubricCount,offline:!navigator.onLine,initialUnchanged:true,alternateRefused:true}
 });await context.close();context=null;
 page=await launch();await context.setOffline(true);
 const second=await page.evaluate(async(first)=>{
  const {nativeName,reportName,nativeStore,store,inspectFitOriginal,fitFixture,ID,OTHER,ck}=window.fixture;
  const b=await store.read(ID);ck(b.verified&&b.report.sourceHead===first.head&&b.report.fitAssociation.fitSha256===first.fitSha&&b.fitBytes.every((v,i)=>v===fitFixture()[i]),'exact reopened originals');
  const recovered=await store.save(OTHER,{explicit:true});ck(recovered.verified&&recovered.report.rubricCount===12&&!recovered.report.fitAssociation,'retry saved STOP');
  ck((await indexedDB.databases()).map(x=>x.name).sort().join(',')===[nativeName,reportName].sort().join(','),'fixtures only');
  // Corrupt cached report; read must fail, not silently rewrite.
  await new Promise((ok,no)=>{const r=indexedDB.open(reportName);r.onerror=no;r.onsuccess=()=>{const db=r.result,t=db.transaction('reports','readwrite'),s=t.objectStore('reports'),g=s.get(OTHER);g.onsuccess=()=>{const v=g.result;v.report.rubrics[0].data.native.totalDistanceM=999;s.put(v,OTHER)};t.oncomplete=()=>{db.close();ok()};t.onabort=()=>{db.close();no(t.error)}}});
  let rejected=false;try{await store.read(OTHER)}catch(e){rejected=e.message==='REPORT-RECOMPUTE-MISMATCH'}ck(rejected,'tampered report rejected');
  return {offline:!navigator.onLine,fitByteEquality:true,reopenedRubrics:b.report.rubricCount,missingReportRecovered:true,tamperingRejected:true,count:(await nativeStore.list()).length,sourceHeadUnchanged:(await nativeStore.read(ID)).header.head===first.head}
 },first);
 assert.ok(first.offline&&second.offline&&second.sourceHeadUnchanged);report={schema:'R32W-report-browser-v1',first,second,fixtureOnly:true,physicalGpsValidated:false,productionWriterAuthorized:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfileRemoved:true}));

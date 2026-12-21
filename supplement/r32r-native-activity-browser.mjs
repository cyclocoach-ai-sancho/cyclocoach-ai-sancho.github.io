// Desktop Chromium real IndexedDB, isolated synthetic data, not a road test.
import http from 'node:http';
import path from 'node:path';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dbName='ccai-native-activities-r32r-test-browser',id='12345678-1234-1234-1234-123456789abc',t=1760000000000;
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32R synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');
 res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,profile=await mkdtemp(path.join(tmpdir(),'r32r-chromium-'));let context,report;
async function launch(){
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block',geolocation:{latitude:49.001,longitude:.001,accuracy:3},permissions:['geolocation'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async({dbName,id,t})=>{
  const {createNativeActivityFixture}=await import('/native-activity/r32r/store.mjs'),{normalizeSample}=await import('/native-activity/r32r/journal.mjs');
  const store=createNativeActivityFixture({dbName,explicit:true});
  const sample=(at,lon=.001)=>normalizeSample({at,position:{timestamp:at,coords:{latitude:49.001,longitude:lon,accuracy:3,altitude:123,altitudeAccuracy:4,speed:5}},heart:{linked:true,valid:true,timestamp:at,value:130},cadence:{linked:true,valid:true,timestamp:at,value:90}});
  window.fixture={store,normalizeSample,sample,dbName,id,t}
 },{dbName,id,t});
 return page
}
try{
 let page=await launch();
 const api=await page.evaluate(async()=>{const {normalizeSample}=window.fixture;const position=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{timeout:5000}));const n=normalizeSample({at:Date.now(),position});return {status:n.gps.status,accuracyM:n.gps.accuracyM,altitudeM:n.gps.altitudeM,actualDevice:false}});
 assert.equal(api.status,'OBSERVED');assert.equal(api.accuracyM,3);
 await context.setOffline(true);
 const first=await page.evaluate(async()=>{const {store,sample,id,t,dbName}=window.fixture;const ck=(b,m)=>{if(!b)throw Error(m)};
  let missing=false;try{await store.list()}catch(e){missing=e.message==='DATABASE-ABSENT'}ck(missing,'absent');ck((await indexedDB.databases()).length===0,'read created DB');
  const started=await store.start({id,at:t});ck(started.header.count===1&&started.analysis===null,'start');
  const batch=await store.append(id,{expectedHead:started.header.head,events:[sample(t+1000),sample(t+2000,.00106)]});
  let stale=false;try{await store.append(id,{expectedHead:started.header.head,events:[sample(t+3000)]})}catch(e){stale=e.message==='HEAD-CONFLICT'}ck(stale,'stale head');
  const races=await Promise.allSettled([store.append(id,{expectedHead:batch.header.head,events:[sample(t+3000,.00112)]}),store.append(id,{expectedHead:batch.header.head,events:[sample(t+3000,.00113)]})]);
  ck(races.filter(x=>x.status==='fulfilled').length===1&&races.filter(x=>x.status==='rejected'&&x.reason.message==='HEAD-CONFLICT').length===1,'concurrent compare and swap');
  let duplicate=false;try{await store.start({id,at:t})}catch{duplicate=true}ck(duplicate,'duplicate id');
  const saved=await store.read(id);ck(saved.header.count===4&&saved.rows.length===4&&saved.analysis===null,'atomic append');
  ck((await store.list()).length===1,'list');
  let early=false;try{await store.analyzeSaved(id)}catch(e){early=e.message==='ACTIVITY-NOT-SAVED'}ck(early,'early analysis');
  ck((await indexedDB.databases()).map(x=>x.name).join(',')===dbName,'only fixture db');
  return {offline:!navigator.onLine,rows:saved.rows.length,head:saved.header.head,stale,duplicate,early,missing,concurrentWinner:1}
 });
 await context.close();context=null;
 page=await launch();await context.setOffline(true);
 const reopen=await page.evaluate(async({head})=>{const {store,sample,id,t,dbName}=window.fixture;const ck=(b,m)=>{if(!b)throw Error(m)};
  const seen=await store.read(id);ck(seen.header.head===head&&seen.rows.length===4&&seen.header.status==='RECORDING','persistent read');
  const interrupted=await store.recover(id,{at:t+100000,expectedHead:head});ck(interrupted.header.status==='INTERRUPTED','explicit interruption');
  let refused=false;try{await store.append(id,{expectedHead:interrupted.header.head,events:[sample(t+100001)]})}catch(e){refused=e.message==='SAMPLE-STATE'}ck(refused,'no automatic resume');
  const resumed=await store.append(id,{expectedHead:interrupted.header.head,events:[{kind:'RESUME',at:t+110000},sample(t+111000),sample(t+112000,.00106),{kind:'PAUSE',at:t+113000},{kind:'RESUME',at:t+114000}]});
  const stopped=await store.finish(id,{at:t+115000,expectedHead:resumed.header.head}),a=stopped.analysis;
  ck(stopped.header.status==='STOPPED'&&a&&a.savedActivity&&a.interruptedMs===107000&&a.pausedMs===1000&&a.recordingMs===7000&&a.observedMs===3000&&a.gradeQualified===false&&a.distanceM===null&&!a.analysisComplete,'partial analysis');
  const retry=await store.analyzeSaved(id);ck(JSON.stringify(retry.analysis)===JSON.stringify(a),'analysis idempotence');
  // Simulate analysis absent after a durable STOP; retry must use the committed journal.
  const secondId='12345678-1234-1234-1234-123456789abd',second=await store.start({id:secondId,at:t});
  await store.append(secondId,{expectedHead:second.header.head,events:[{kind:'STOP',at:t+1000}]});
  const pending=await store.read(secondId);ck(pending.analysisPending&&pending.header.status==='STOPPED','saved pending');
  const repaired=await store.analyzeSaved(secondId);ck(repaired.analysis.savedActivity&&!repaired.analysisPending,'pending analysis recovered');
  const db=await new Promise((ok,no)=>{const r=indexedDB.open(dbName,1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const tx=db.transaction(['events'],'readwrite'),finished=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=no});
  const events=tx.objectStore('events'),r=events.get([id,1]);r.onsuccess=()=>{const row=r.result;row.event.heart.value=140;events.put(row,[id,1])};
  await finished;db.close();
  let tampered=false;try{await store.read(id)}catch(e){tampered=e.message==='JOURNAL-DIGEST'}ck(tampered,'tampered row');
  return {offline:!navigator.onLine,seen:seen.rows.length,refused,stopped:stopped.header.status,interruptedMs:a.interruptedMs,pausedMs:a.pausedMs,observedMs:a.observedMs,analysisPendingRecovered:true,tampered}
 },{head:first.head});
 assert.ok(first.offline&&reopen.offline);
 report={schema:'R32R-synthetic-native-activity-indexeddb-v1',simulatedGeolocation:api,first,reopen,androidValidated:false,offlinePageReloadValidated:false,productionDatabaseAuthorized:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfileRemoved:true}));

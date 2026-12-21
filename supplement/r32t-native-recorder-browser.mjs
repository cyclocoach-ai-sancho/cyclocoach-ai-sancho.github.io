// Real browser watchPosition, Web Locks and IndexedDB with browser-simulated
// location and synthetic standard BLE GATT notifications. Not a physical ride.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32T synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,temp=await mkdtemp(path.join(tmpdir(),'r32t-chromium-'));let context,report;
async function launch(){
 context=await chromium.launchPersistentContext(temp,{headless:true,args:['--no-sandbox'],serviceWorkers:'block',geolocation:{latitude:49.001,longitude:.001,accuracy:3},permissions:['geolocation']});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  const {createNativeActivityFixture}=await import('/native-activity/r32r/store.mjs'),{createBrowserObservations,acquireRecorderLease}=await import('/native-activity/r32t/browser-observations.mjs'),{createNativeRecorderFixture}=await import('/native-activity/r32t/recorder.mjs');
  const dbName='ccai-native-activities-r32r-test-r32t',store=createNativeActivityFixture({dbName,explicit:true});
  class Characteristic extends EventTarget{async startNotifications(){return this}feed(value){this.value=value;this.dispatchEvent(new Event('characteristicvaluechanged'))}}
  function paired(id,serviceId,charId){
   const device=new EventTarget(),characteristic=new Characteristic();device.id=id;device.gatt={connected:false,async connect(){this.connected=true;return this},disconnect(){if(this.connected){this.connected=false;device.dispatchEvent(new Event('gattserverdisconnected'))}},async getPrimaryService(wanted){if(wanted!==serviceId)throw Error('wrong service');return {async getCharacteristic(c){if(c!==charId)throw Error('wrong characteristic');return characteristic}}}};
   return {device,characteristic}
  }
  const h=paired('polar-fixture',0x180d,0x2a37),c=paired('wahoo-fixture',0x1816,0x2a5b),storage={getItem:()=>JSON.stringify({heart:h.device.id,cadence:c.device.id})};
  const source=createBrowserObservations({nav:{geolocation:navigator.geolocation,locks:navigator.locks,bluetooth:{getDevices:async()=>[h.device,c.device]}},storage,visible:()=>true});
  const recorder=createNativeRecorderFixture({explicit:true,store,source,visible:()=>true});
  const pause=ms=>new Promise(r=>setTimeout(r,ms)),user={explicit:true,atRest:true},ck=(b,m)=>{if(!b)throw Error(m)};
  const waitFor=async(fn,label)=>{for(let i=0;i<80;i++){if(fn())return;await pause(100)}throw Error(label)};
  let rev=0,ticks=0;
  function crank(){const v=new DataView(new ArrayBuffer(5));v.setUint8(0,2);v.setUint16(1,rev,true);v.setUint16(3,ticks,true);c.characteristic.feed(v)}
  function heart(){h.characteristic.feed(new DataView(Uint8Array.from([0,130]).buffer))}
  function nextCrank(){rev++;ticks+=683;crank()}
  window.fixture={store,source,recorder,pause,user,ck,waitFor,heart,crank,nextCrank,h,c,acquireRecorderLease,dbName}
 });
 return page
}
try{
 let page=await launch();await context.setOffline(true);
 const first=await page.evaluate(async()=>{
  const {store,source,recorder,pause,user,ck,waitFor,heart,crank,nextCrank,h,c,acquireRecorderLease,dbName}=window.fixture;
  const prepared=await recorder.prepare(user);ck(prepared.state==='READY','prepare');
  await waitFor(()=>source.read().gps.status==='OBSERVED'&&h.device.gatt.connected&&c.device.gatt.connected,'geolocation or GATT');
  let locked=false;try{const release=await acquireRecorderLease();release()}catch(e){locked=e.message==='AUTRE-SESSION'}ck(locked,'shared lease');
  heart();crank();await pause(670);heart();nextCrank();
  await waitFor(()=>source.read().heart.status==='OBSERVED'&&source.read().cadence.status==='OBSERVED','notifications');
  const started=await recorder.start(user);ck(started.state==='RECORDING','start');
  await pause(670);heart();nextCrank();await recorder.tick();await pause(670);heart();nextCrank();await recorder.tick();
  const saved=await store.read(started.activityId);ck(saved.rows.length===3&&saved.rows[1].event.heart.value===130&&saved.rows[1].event.cadence.value>89&&saved.rows[1].event.cadence.value<91,'standard packets');
  ck(saved.rows[2].event.cadence.timestamp>saved.rows[1].event.cadence.timestamp,'notification timestamps');
  ck(saved.rows[1].event.gps.altitudeM===null,'no synthetic GPS altitude');
  await pause(50);await recorder.pause(user);await pause(100);await recorder.resume(user);await pause(670);heart();nextCrank();await recorder.tick();
  const durable=await store.read(started.activityId);ck(durable.header.status==='RECORDING'&&durable.rows.length===6,'checkpoint');
  ck((await indexedDB.databases()).map(x=>x.name).join(',')===dbName,'fixture only');
  // Close the browser while active: do not call a fake lifecycle/STOP or cut BLE.
  return {id:started.activityId,head:durable.header.head,rows:durable.rows.length,heart:durable.rows[1].event.heart.value,cadence:durable.rows[1].event.cadence.value,locked,offline:!navigator.onLine,altitudeM:durable.rows[1].event.gps.altitudeM}
 });
 await context.close();context=null;
 page=await launch();await context.setOffline(true);
 const reopen=await page.evaluate(async({id,head})=>{
  const {store,source,recorder,pause,user,ck,waitFor,heart,crank,nextCrank,h,c}=window.fixture;
  const prepared=await recorder.prepare(user);ck(prepared.state==='RECOVERY-REQUIRED'&&prepared.unclosed.length===1,'recovery pending');
  ck((await store.read(id)).header.head===head,'persisted head');
  const recovered=await recorder.recover({...user,id});ck(recovered.state==='INTERRUPTED'&&recovered.durableEvents===7,'explicit interruption');
  await waitFor(()=>source.read().gps.status==='OBSERVED'&&h.device.gatt.connected&&c.device.gatt.connected,'reconnected');
  heart();crank();await pause(670);heart();nextCrank();await recorder.resume(user);await pause(670);heart();nextCrank();await recorder.tick();await pause(670);heart();nextCrank();await recorder.tick();
  await pause(50);const stopped=await recorder.finish(user);ck(stopped.state==='SAVED'&&stopped.analysis.interruptedMs>0&&stopped.analysis.analysisComplete===false&&stopped.analysis.distanceM===null&&!stopped.analysis.gradeQualified,'stop analysis');
  const final=await store.read(id);ck(final.header.status==='STOPPED'&&final.rows.length===11&&final.analysis.heart.mean===130&&final.analysis.cadence.mean>89,'persisted analysis');
  return {rows:final.rows.length,interruptedMs:final.analysis.interruptedMs,heart:final.analysis.heart.mean,cadence:final.analysis.cadence.mean,analysisComplete:final.analysis.analysisComplete,offline:!navigator.onLine,stopped:true}
 },{id:first.id,head:first.head});
 assert.ok(first.offline&&reopen.offline);
 report={schema:'R32T-synthetic-browser-native-recorder-v1',first,reopen,gpsSimulated:true,blePacketsSimulated:true,physicalGpsBleValidated:false,androidValidated:false,productionWriterAuthorized:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfileRemoved:true}));

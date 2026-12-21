// Temporary Chromium profiles, all originals and journals fabricated. No
// production user data. Real IndexedDB, encryption, OPFS and persistent reread.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32AC synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,temp=await mkdtemp(path.join(tmpdir(),'r32ac-chromium-'));let context,report;const outside=[];
async function launch(profile){
 context=await chromium.launchPersistentContext(path.join(temp,profile),{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});context.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  window.api={v5:await import('/origin-backup/snapshot-v5.mjs'),v6:await import('/origin-backup/snapshot-v6.mjs'),inventory:await import('/origin-backup/inventory-v6.mjs'),selected:await import('/origin-backup/selected-restore-v6.mjs'),receipt:await import('/origin-backup/saved-copy-v6.mjs'),validation:await import('/origin-backup/route-context-validation-v1.mjs'),coachValidation:await import('/origin-backup/coach-report-validation-v1.mjs'),fixtures:await import('/native-activity/r32ac/fixtures.mjs'),nativeFixtures:await import('/native-activity/r32x/fixtures.mjs'),routeFixtures:await import('/coach-route-forecast/route-use-v4/fixtures.mjs'),context:await import('/native-activity/r32ab/context.mjs'),device:await import('/native-activity/r32ac/device-context.mjs'),recovery:await import('/startup/recovery-source-v6.mjs'),seal:await import('/coach-route-forecast/long-distance/verified-seal-v1.mjs')};
  window.ck=(b,m)=>{if(!b)throw Error(m)};
  window.request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  window.tx=async(db,stores,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,mode);let value;try{value=fn(t)}catch(e){t.abort();no(e);return}t.oncomplete=()=>ok(value?.result);t.onabort=()=>no(t.error??Error('abort'))});
  window.refuse=async(fn,label)=>{try{await fn()}catch{return true}throw Error(label)};
  window.seed=async(name,schemas,stores)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{for(const s of schemas){const t=r.result.createObjectStore(s.name);for(const i of s.indexes)t.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}};const db=await request(r);try{await tx(db,schemas.map(s=>s.name),'readwrite',t=>{for(const s of stores)for(const [k,v] of s.rows)t.objectStore(s.name).add(v,k)})}finally{db.close()}};
  window.pass='synthetic R32AC backup secret';
 });return page
}
try{
 let p=await launch('source');await context.setOffline(true);
 const source=await p.evaluate(async()=>{
  const {v5,v6,inventory,receipt,fixtures,nativeFixtures,routeFixtures,context:routeContext,device,recovery,validation,seal}=api,{ID,OTHER,START}=nativeFixtures,{PENDING}=fixtures,{route,gpx}=routeFixtures;
  const x=await fixtures.contextFixture(),raw=gpx([route(),route(700000,700200,100,103)]);
  // A real multi-item original and a free-GPX reservation share no workout.
  const token=await routeContext.prepareRouteContext({explicit:true,mode:'FREE-GPX',candidates:[{id:'free',source:'imported',bytes:raw,itemIndex:1}],selectedId:'free'});
  const gpxPending='10000000-0000-4000-8000-000000000005';x.contexts[0].rows.push([gpxPending,await device.makeDeviceReservation(token,{explicit:true,activityId:gpxPending,startAt:START+345600000})]);
  // Old V5 export contains native + FIT, but cannot include the new source.
  await seed(inventory.ACTIVITY_DB,nativeFixtures.nativeSchemas(),x.native);await seed(inventory.REPORT_DB,nativeFixtures.reportSchemas(),x.reports);
  const old=[];for await(const v of v5.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144}))old.push({name:v.file.name,bytes:Array.from(new Uint8Array(await v.file.arrayBuffer()))});
  await seed(inventory.ROUTE_DB,fixtures.contextSchemas(),x.contexts);
  const f=indexedDB.open('ccai-native-route-r32ab-test-r32ac',1);f.onupgradeneeded=()=>f.result.createObjectStore('excluded').add('synthetic','key');(await request(f)).close();
  const inv=await inventory.inspectOrigin({explicit:true});ck(inv.databases.length===34&&inv.excludedFixtureCount===1&&!inv.unknownDatabases.length,'V6 inventory');
  const scoped=await recovery.recoveryAwareSourceIdbV6({explicit:true}),options={explicit:true,idleConfirmed:true,volumeBytes:262144,idb:scoped};
  ck(await refuse(()=>v5.captureSnapshot({explicit:true,idleConfirmed:true}),'V5 omitted route'),'V5 blocks');
  const db=await request(indexedDB.open(inventory.ROUTE_DB));try{
   const key=x.g.terrainToken.key,old=await tx(db,['terrains'],'readonly',t=>t.objectStore('terrains').get(key)),changed=structuredClone(old);changed.tiles[0].bytes[300]^=1;await tx(db,['terrains'],'readwrite',t=>t.objectStore('terrains').put(changed,key));ck(await refuse(()=>v6.captureSnapshot(options),'bad TIFF exported'),'tampered tile rejected');await tx(db,['terrains'],'readwrite',t=>t.objectStore('terrains').put(old,key));
  }finally{db.close()}
  const snap=await v6.captureSnapshot(options),files=[];let rec;for await(const v of receipt.exportWithReceipt(pass,pass,options)){ck(v.proof.localReadbackVerified,'volume-readback');files.push({name:v.file.name,bytes:Array.from(new Uint8Array(await v.file.arrayBuffer()))});if(v.final)rec=v.receipt}
  ck(rec?.format===v6.SNAPSHOT_SCHEMA,'V6 receipt');await seal.assertExactBlob(snap.blob,(await v6.captureSnapshot(options)).blob);
  const v=await validation.validateRouteContextRows(x.native,x.contexts);ck(v.summary.terrainSets===1&&v.summary.pendingReservations===2&&v.summary.linkedActivities===2&&v.summary.unboundActivities===1,'source status');
  return {old,files,receipt:rec,rows:snap.manifest.rowCount,head:x.native[2].rows.find(r=>r[0]===ID)[1].head,gpxPending,semantic:v.summary,offline:!navigator.onLine,sourceUnchanged:true,tamperingRejected:true,V5CannotOmitNewSource:true,oldVolumes:old.length,newVolumes:files.length}
 });await context.close();context=null;p=await launch('target');await context.setOffline(true);
 const restored=await p.evaluate(async({old,files,receipt:rec,rows})=>{
  const {selected,inventory,receipt}=api,asFiles=xs=>xs.map(x=>new File([Uint8Array.from(x.bytes)],x.name)),options={explicit:true,isolatedConfirmed:true};
  ck(await refuse(()=>selected.restoreSelectedOriginVolumes(asFiles(files.slice(0,-1)),pass,options),'incomplete accepted'),'missing closure');
  ck(await refuse(()=>receipt.verifySavedOriginVolumes(asFiles(files),'incorrect password',{explicit:true}),'wrong password accepted'),'wrong secret');
  ck(await refuse(()=>receipt.verifySavedOriginVolumes(asFiles(old),pass,{explicit:true,receipt:rec}),'wrong set accepted'),'receipt mismatch');
  const verified=await receipt.verifySavedOriginVolumes(asFiles(files).reverse(),pass,{explicit:true,receipt:rec});ck(verified.exactGeneratedSetVerified&&verified.rows===rows&&!verified.candidateCreated,'receipt verification');
  ck((await selected.listAllRecoveryCandidates({explicit:true})).length===0,'candidate before restore');
  const proof=await selected.restoreSelectedOriginVolumes(asFiles(files).reverse(),pass,options);ck(proof.status==='VERIFIED'&&proof.rows===rows&&proof.format==='CCAI-origin-snapshot-v6'&&proof.verifiedAfterTemporaryRemoval&&!proof.liveRestorePerformed,'V6 proof');
  const legacy=await selected.restoreSelectedOriginVolumes(asFiles(old),pass,options);ck(legacy.status==='VERIFIED'&&legacy.format==='CCAI-origin-snapshot-v5','V5 compatible');
  ck(await refuse(()=>selected.discardSelectedIncompleteCandidate(proof.format,proof.id,{explicit:true,confirmation:proof.id}),'verified deleted'),'protect candidate');
  const i=await inventory.inspectOrigin({explicit:true});ck(i.databases.every(x=>x.version===null)&&!i.unknownDatabases.length,'no live DB');
  return {id:proof.id,rows:proof.rows,format:proof.format,offline:!navigator.onLine,legacyFormat:legacy.format,receiptVerified:true,verifiedAfterTemporaryRemoval:true,noLiveDatabase:true,verifiedProtected:true,wrongPasswordRefused:true,wrongReceiptRefused:true}
 },{old:source.old,files:source.files,receipt:source.receipt,rows:source.rows});
 await context.close();context=null;p=await launch('target');await context.setOffline(true);
 const reopened=await p.evaluate(async({id,head,gpxPending})=>{
  const {inventory,validation,coachValidation,selected,fixtures,nativeFixtures,routeFixtures,seal}=api,db=await request(indexedDB.open(inventory.STAGING));
  try{
   const candidate=await tx(db,['candidates'],'readonly',t=>t.objectStore('candidates').get(id));ck(candidate.status==='VERIFIED','persisted candidate');
   const rows=await tx(db,['rows'],'readonly',t=>t.objectStore('rows').getAll(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])));
   const stores=(name,names)=>names.map(s=>({name:s,rows:rows.filter(r=>r.database===name&&r.store===s).map(r=>[r.key,r.value])}));
   const n=stores(inventory.ACTIVITY_DB,['analyses','events','sessions']),r=stores(inventory.REPORT_DB,['fits','reports']),c=stores(inventory.ROUTE_DB,['reservations','terrains']);
   const v=await validation.validateRouteContextRows(n,c),fit=await coachValidation.validateCoachReportRows(n,r);
   ck(v.summary.pendingReservations===2&&v.summary.linkedActivities===2&&v.summary.unboundActivities===1&&v.summary.terrainSets===1,'semantic route');
   ck(fit.summary.associatedFits===1&&fit.summary.pendingFits===1,'FIT links preserved');
   const original=await fixtures.makeGeneratedContext(),actual=c[1].rows[0][1],raw=c[0].rows.find(r=>r[0]===gpxPending)[1].artifacts[0].bytes,expected=routeFixtures.gpx([routeFixtures.route(),routeFixtures.route(700000,700200,100,103)]);
   await seal.assertExactBlob(new Blob([actual.manifestBytes]),new Blob([original.terrainRow.manifestBytes]));await seal.assertExactBlob(new Blob([actual.tiles[0].bytes]),new Blob([original.terrainRow.tiles[0].bytes]));await seal.assertExactBlob(new Blob([raw]),new Blob([expected]));
   ck(v.linked.find(x=>x.id===nativeFixtures.ID).sourceHead===head,'exact source head');ck((await selected.listAllRecoveryCandidates({explicit:true})).length===2,'two persistent copies');
   ck((await inventory.inspectOrigin({explicit:true})).databases.every(x=>x.version===null),'no live DB after reopen');
   return {semantic:v.summary,fitAssociated:fit.summary.associatedFits,fitPending:fit.summary.pendingFits,offline:!navigator.onLine,manifestExact:true,tiffExact:true,gpxExact:true,noLiveDatabase:true}
  }finally{db.close()}
 },{id:restored.id,head:source.head,gpxPending:source.gpxPending});
 assert.ok(source.offline&&restored.offline&&reopened.offline);assert.deepEqual(outside,[]);
 const {old,files,receipt,...summary}=source;report={status:'R32AC-BROWSER-OK',source:summary,restored,reopened,externalRequests:outside.length,androidValidated:false,realUserDatabaseOpened:false,liveRestorePerformed:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfilesRemoved:true}));

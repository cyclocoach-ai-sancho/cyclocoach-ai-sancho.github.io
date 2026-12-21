// Isolated synthetic desktop browser origins/profiles. No personal activity, actual
// phone, or production app write. DEVICE is simulated to exercise the reserved schema.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32S synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,temp=await mkdtemp(path.join(tmpdir(),'r32s-chromium-'));let context,report;
async function launch(profile){
 context=await chromium.launchPersistentContext(path.join(temp,profile),{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  window.api={v3:await import('/origin-backup/snapshot-v3.mjs'),v4:await import('/origin-backup/snapshot-v4.mjs'),inventory:await import('/origin-backup/inventory-v4.mjs'),selected:await import('/origin-backup/selected-restore-v4.mjs'),activity:await import('/origin-backup/native-activity-validation-v1.mjs'),journal:await import('/native-activity/r32r/journal.mjs'),analysis:await import('/native-activity/r32r/analysis.mjs')};
  window.ck=(b,m)=>{if(!b)throw Error(m)};
  window.request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  window.tx=async(db,stores,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,mode);let value;try{value=fn(t)}catch(e){t.abort();no(e);return}t.oncomplete=()=>ok(value?.result);t.onabort=()=>no(t.error??Error('abort'))});
  window.refuse=async(fn,label)=>{try{await fn()}catch{return true}throw Error(label)};
  window.pass='synthetic R32S backup secret';
 });
 return page
}
try{
 let page=await launch('source');await context.setOffline(true);
 const source=await page.evaluate(async()=>{
  const {v3,v4,inventory,activity,journal,analysis}=window.api,{ck,request,tx,refuse,pass}=window;
  const legacy=indexedDB.open('CycloCoach',1);legacy.onupgradeneeded=()=>{legacy.result.createObjectStore('rides').add({id:'synthetic-ride',data:new Uint8Array(160000).fill(17)},'synthetic');legacy.result.createObjectStore('settings').add({tag:'synthetic'},'key')};(await request(legacy)).close();
  localStorage.setItem(inventory.LOCAL_KEYS[0],'synthetic-settings');
  async function collect(api){const files=[];for await(const v of api.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:131072})){ck(v.proof.localReadbackVerified,'volume-readback');files.push({name:v.file.name,bytes:Array.from(new Uint8Array(await v.file.arrayBuffer()))});if(v.final)ck(v.proof.allGeneratedVolumesReadbackVerified,'closure')};return files}
  const old=await collect(v3);
  const a='12345678-1234-1234-1234-123456789abc',b='12345678-1234-1234-1234-123456789abd',c='12345678-1234-1234-1234-123456789abe',t=1760000000000;
  async function ride(id,stop){const x=await journal.beginJournal(id,t,{provenance:'DEVICE'});const y=await journal.appendJournal(x.header,[journal.normalizeSample({at:t+1000,position:{timestamp:t+1000,coords:{latitude:49,longitude:0,accuracy:4,altitude:123,speed:5}},heart:{linked:true,valid:true,timestamp:t+1000,value:130},cadence:{linked:true,valid:true,timestamp:t+1000,value:90}}),...(stop?[{kind:'STOP',at:t+2000}]:[])]);return {header:y.header,rows:[x.row,...y.rows]}}
  const x=await ride(a,true),y=await ride(b,false),z=await ride(c,true),initial=await analysis.analyzeNativeActivity(x.header,x.rows);
  const native=indexedDB.open(inventory.ACTIVITY_DB,1);native.onupgradeneeded=()=>{for(const s of activity.ACTIVITY_STORES)native.result.createObjectStore(s)};const db=await request(native);
  try{
   await tx(db,activity.ACTIVITY_STORES,'readwrite',tr=>{for(const v of [x,y,z]){tr.objectStore('sessions').add(v.header,v.header.id);for(const r of v.rows)tr.objectStore('events').add(r,[r.id,r.seq])}tr.objectStore('analyses').add(initial,a)});
   const fixture=indexedDB.open('ccai-native-activities-r32r-test-r32s',1);fixture.onupgradeneeded=()=>fixture.result.createObjectStore('excluded').add('not personal','test');(await request(fixture)).close();
   const snap=await v4.captureSnapshot({explicit:true,idleConfirmed:true});ck(snap.manifest.rowCount===14&&snap.manifest.databases.length===32,'inventory');
   const inspected=await inventory.inspectOrigin({explicit:true});ck(inspected.excludedFixtureCount===1&&inspected.unknownDatabases.length===0,'excluded');
   ck(await refuse(()=>v3.captureSnapshot({explicit:true,idleConfirmed:true}),'old export loses native'),'old export refused');
   await tx(db,['analyses'],'readwrite',tr=>tr.objectStore('analyses').put({...initial,distanceM:999},a));
   ck(await refuse(()=>v4.captureSnapshot({explicit:true,idleConfirmed:true}),'corrupt source'),'corrupt refused');
   await tx(db,['analyses'],'readwrite',tr=>tr.objectStore('analyses').put(initial,a));
   const files=await collect(v4),after=await v4.captureSnapshot({explicit:true,idleConfirmed:true});
   const beforeRows=[],afterRows=[];await v4.parseSnapshot(snap.blob,{onRecord:r=>beforeRows.push(r)});await v4.parseSnapshot(after.blob,{onRecord:r=>afterRows.push(r)});ck(JSON.stringify(beforeRows)===JSON.stringify(afterRows),'source changed');
   return {old,files,expectedRows:14,expectedNativeRows:12,head:x.header.head,oldVolumes:old.length,newVolumes:files.length,offline:!navigator.onLine,sourceUnchanged:true,fixtureExcluded:true,corruptionRefused:true,oldExportRefused:true}
  }finally{db.close()}
 });
 await context.close();context=null;
 page=await launch('target');await context.setOffline(true);
 const restored=await page.evaluate(async({old,files,expectedRows})=>{
  const {selected,inventory}=window.api,{ck,refuse,pass}=window,asFiles=xs=>xs.map(x=>new File([Uint8Array.from(x.bytes)],x.name));
  const options={explicit:true,isolatedConfirmed:true};
  ck(await refuse(()=>selected.restoreSelectedOriginVolumes(asFiles(files.slice(0,-1)),pass,options),'incomplete archive accepted'),'missing closure');
  ck((await selected.listAllRecoveryCandidates({explicit:true})).length===0,'candidate before authentication');
  const proof=await selected.restoreSelectedOriginVolumes(asFiles(files).reverse(),pass,options);
  ck(proof.status==='VERIFIED'&&proof.rows===expectedRows&&proof.format==='CCAI-origin-snapshot-v4'&&proof.verifiedAfterTemporaryRemoval&&proof.liveRestorePerformed===false,'v4 proof');
  const legacy=await selected.restoreSelectedOriginVolumes(asFiles(old),pass,options);ck(legacy.status==='VERIFIED'&&legacy.rows===2&&legacy.format==='CCAI-origin-snapshot-v3','old v3 compatible');
  const inv=await inventory.inspectOrigin({explicit:true});ck(inv.databases.every(d=>d.version===null)&&inv.unknownDatabases.length===0,'live database created');
  const list=await selected.listAllRecoveryCandidates({explicit:true});ck(list.length===2&&list.every(c=>c.status==='VERIFIED'),'catalogue');
  ck(await refuse(()=>selected.discardSelectedIncompleteCandidate(proof.format,proof.id,{explicit:true,confirmation:proof.id}),'verified candidate deleted'),'protected');
  return {id:proof.id,rows:proof.rows,format:proof.format,offline:!navigator.onLine,verifiedAfterTemporaryRemoval:true,legacyRestored:true,legacyFormat:legacy.format,noLiveDatabase:true,verifiedProtected:true}
 },{old:source.old,files:source.files,expectedRows:source.expectedRows});
 await context.close();context=null;
 page=await launch('target');await context.setOffline(true);
 const reopen=await page.evaluate(async({id,head,expectedNativeRows})=>{
  const {inventory,activity,selected}=window.api,{ck,request,tx}=window;
  const db=await request(indexedDB.open(inventory.STAGING));
  try{
   const candidate=await tx(db,['candidates'],'readonly',t=>t.objectStore('candidates').get(id));ck(candidate.status==='VERIFIED','durable candidate');
   const rows=[];for(let i=0;i<candidate.manifest.rowCount;i++)rows.push(await tx(db,['rows'],'readonly',t=>t.objectStore('rows').get([id,i])));
   const native=rows.filter(r=>r.database===inventory.ACTIVITY_DB);ck(native.length===expectedNativeRows,'native row count');
   const stores=activity.ACTIVITY_STORES.map(name=>({name,rows:native.filter(r=>r.store===name).map(r=>[r.key,r.value])}));
   const semantic=await activity.validateNativeActivityRows(stores);ck(semantic.activities===3&&semantic.stopped===2&&semantic.pendingAnalysis===1&&semantic.unclosed===1&&semantic.events===8,'semantic restoration');
   ck(stores[0].rows[0][1].sourceHead===head&&stores[0].rows[0][1].distanceM===null&&stores[0].rows[0][1].analysisComplete===false,'analysis integrity');
   const inv=await inventory.inspectOrigin({explicit:true});ck(inv.databases.every(d=>d.version===null),'not live');
   ck((await selected.listAllRecoveryCandidates({explicit:true})).length===2,'list persistent');
   return {semantic,offline:!navigator.onLine,noLiveDatabase:true,analysisStillPartial:true}
  }finally{db.close()}
 },{id:restored.id,head:source.head,expectedNativeRows:source.expectedNativeRows});
 assert.ok(source.offline&&restored.offline&&reopen.offline);
 const {old,files,...summary}=source;report={schema:'R32S-synthetic-native-activity-backup-v4-v1',source:summary,restored,reopen,androidValidated:false,realUserDatabaseOpened:false,liveRestorePerformed:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfilesRemoved:true}));

// Two isolated Chromium profiles, synthetic data only. V5 report archive,
// authenticated saved-copy receipt, V4 compatibility, persistent isolated readback.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R32X synthetic fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,temp=await mkdtemp(path.join(tmpdir(),'r32x-chromium-'));let context,report;
async function launch(profile){
 context=await chromium.launchPersistentContext(path.join(temp,profile),{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  window.api={v4:await import('/origin-backup/snapshot-v4.mjs'),v5:await import('/origin-backup/snapshot-v5.mjs'),inventory:await import('/origin-backup/inventory-v5.mjs'),selected:await import('/origin-backup/selected-restore-v5.mjs'),receipt:await import('/origin-backup/saved-copy-v5.mjs'),validation:await import('/origin-backup/coach-report-validation-v1.mjs'),native:await import('/native-activity/r32u/device-store-bank.mjs'),bank:await import('/native-activity/r32x/device-report-bank.mjs'),fixtures:await import('/native-activity/r32x/fixtures.mjs'),recovery:await import('/startup/recovery-source-v5.mjs')};
  window.ck=(b,m)=>{if(!b)throw Error(m)};
  window.request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  window.tx=async(db,stores,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,mode);let value;try{value=fn(t)}catch(e){t.abort();no(e);return}t.oncomplete=()=>ok(value?.result);t.onabort=()=>no(t.error??Error('abort'))});
  window.refuse=async(fn,label)=>{try{await fn()}catch{return true}throw Error(label)};
  window.pass='synthetic R32X backup secret';
 });return page
}
try{
 let page=await launch('source');await context.setOffline(true);
 const source=await page.evaluate(async()=>{
  const {v4,v5,inventory,receipt,native,bank,fixtures,recovery}=window.api,{ck,request,tx,refuse,pass}=window,{ID,OTHER,THIRD,START,fitFixture,sampleEvents}=fixtures;
  const n=native.createNativeActivityDeviceBank({explicit:true}),b=bank.createCoachReportDeviceBank({explicit:true,nativeStore:n});
  async function begin(id,start,len){let x=await n.start({at:start,id});const events=sampleEvents({start,n:len});for(let i=0;i<events.length;i+=60)x=await n.append(id,{expectedHead:x.header.head,events:events.slice(i,i+60)});return x.header}
  const scoped=await recovery.recoveryAwareSourceIdbV5({explicit:true}),options={explicit:true,idleConfirmed:true,volumeBytes:262144,idb:scoped};
  const h=await begin(ID,START,180),initial=await n.finish(ID,{at:START+181000,expectedHead:h.head});
  const old=[];for await(const v of v4.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144}))old.push({name:v.file.name,bytes:Array.from(new Uint8Array(await v.file.arrayBuffer()))});
  const saved=await b.save(ID,{explicit:true});ck(saved.report.rubricCount===12,'report recovery');
  const raw=fitFixture(),alternate=fitFixture({hr:131}),a=await b.importFit(raw,{explicit:true}),dup=await b.importFit(raw,{explicit:true}),alt=await b.importFit(alternate,{explicit:true});
  ck(a.newOriginal&&!dup.newOriginal&&alt.newOriginal&&!a.independentActivityCreated,'raw original idempotence');
  const reviewed=await b.reviewFit(a.sha256,{explicit:true});ck(reviewed.status==='UNIQUE-CANDIDATE','review');
  const linked=await b.save(ID,{explicit:true,confirmFitSha:a.sha256});ck(linked.report.logicalActivityCount===1&&linked.fitSha===a.sha256,'associated');
  ck(await refuse(()=>b.save(ID,{explicit:true,confirmFitSha:alt.sha256}),'alternate replaced'),'alternate refused');
  const second=await begin(OTHER,START+86400000,20),automatic=await b.finish(OTHER,{at:START+86421000,expectedHead:second.head});ck(automatic.report.rubricCount===12&&automatic.fitSha===null,'automatic report');
  const third=await begin(THIRD,START+172800000,10);await n.finish(THIRD,{at:START+172811000,expectedHead:third.head});ck(await b.read(THIRD)===null,'pending STOP');
  ck((await n.read(ID)).header.head===initial.header.head,'original head changed');
  const fx=indexedDB.open('ccai-native-report-r32w-test-r32x',1);fx.onupgradeneeded=()=>fx.result.createObjectStore('excluded').add('synthetic','key');(await request(fx)).close();
  const inv=await inventory.inspectOrigin({explicit:true});ck(inv.databases.length===33&&inv.excludedFixtureCount===1&&!inv.unknownDatabases.length,'inventory');
  ck(await refuse(()=>v4.captureSnapshot({explicit:true,idleConfirmed:true}),'V4 lost report DB'),'old export refused');
  const db=await request(indexedDB.open(inventory.REPORT_DB));try{
   const original=await tx(db,['reports'],'readonly',t=>t.objectStore('reports').get(ID)),changed=structuredClone(original);changed.report.rubrics[0].data.native.totalDistanceM=NaN;
   await tx(db,['reports'],'readwrite',t=>t.objectStore('reports').put(changed,ID));ck(await refuse(()=>v5.captureSnapshot(options),'tampered report accepted'),'tampered report rejected');
   await tx(db,['reports'],'readwrite',t=>t.objectStore('reports').put(original,ID));
  }finally{db.close()}
  const snap=await v5.captureSnapshot(options),files=[];let rec;
  for await(const v of receipt.exportWithReceipt(pass,pass,options)){ck(v.proof.localReadbackVerified,'volume-readback');files.push({name:v.file.name,bytes:Array.from(new Uint8Array(await v.file.arrayBuffer()))});if(v.final)rec=v.receipt}
  ck(rec?.format===v5.SNAPSHOT_SCHEMA,'new receipt');
  const after=await v5.captureSnapshot(options);const same=await (await import('/coach-route-forecast/long-distance/verified-seal-v1.mjs')).assertExactBlob(snap.blob,after.blob);ck((await n.list()).length===3,'no additional native');
  return {old,files,receipt:rec,rows:snap.manifest.rowCount,head:initial.header.head,linkedSha:a.sha256,pendingSha:alt.sha256,oldVolumes:old.length,newVolumes:files.length,offline:!navigator.onLine,sourceUnchanged:true,tamperingRejected:true,oldExportRefused:true,automaticReport:true}
 });await context.close();context=null;
 page=await launch('target');await context.setOffline(true);
 const restored=await page.evaluate(async({old,files,receipt:exportReceipt,rows})=>{
  const {selected,inventory,receipt}=window.api,{ck,refuse,pass}=window,asFiles=xs=>xs.map(x=>new File([Uint8Array.from(x.bytes)],x.name));
  const options={explicit:true,isolatedConfirmed:true};ck(await refuse(()=>selected.restoreSelectedOriginVolumes(asFiles(files.slice(0,-1)),pass,options),'incomplete accepted'),'missing closure');
  const verified=await receipt.verifySavedOriginVolumes(asFiles(files).reverse(),pass,{explicit:true,receipt:exportReceipt});ck(verified.exactGeneratedSetVerified&&verified.rows===rows&&!verified.candidateCreated,'receipt verification');
  ck((await selected.listAllRecoveryCandidates({explicit:true})).length===0,'candidate before restore');
  const proof=await selected.restoreSelectedOriginVolumes(asFiles(files).reverse(),pass,options);ck(proof.status==='VERIFIED'&&proof.rows===rows&&proof.format==='CCAI-origin-snapshot-v5'&&proof.verifiedAfterTemporaryRemoval&&!proof.liveRestorePerformed,'V5 proof');
  const legacy=await selected.restoreSelectedOriginVolumes(asFiles(old),pass,options);ck(legacy.status==='VERIFIED'&&legacy.format==='CCAI-origin-snapshot-v4','old V4 compatible');
  ck(await refuse(()=>selected.discardSelectedIncompleteCandidate(proof.format,proof.id,{explicit:true,confirmation:proof.id}),'verified deleted'),'protect candidate');
  const inv=await inventory.inspectOrigin({explicit:true});ck(inv.databases.every(x=>x.version===null)&&!inv.unknownDatabases.length,'no live DB');
  return {id:proof.id,rows:proof.rows,format:proof.format,offline:!navigator.onLine,legacyRestored:true,legacyFormat:legacy.format,receiptVerified:true,verifiedAfterTemporaryRemoval:true,noLiveDatabase:true,verifiedProtected:true}
 },{old:source.old,files:source.files,receipt:source.receipt,rows:source.rows});
 await context.close();context=null;page=await launch('target');await context.setOffline(true);
 const reopened=await page.evaluate(async({id,head,linkedSha,pendingSha})=>{
  const {inventory,validation,selected,fixtures}=window.api,{ck,request,tx}=window,db=await request(indexedDB.open(inventory.STAGING));
  try{
   const candidate=await tx(db,['candidates'],'readonly',t=>t.objectStore('candidates').get(id));ck(candidate.status==='VERIFIED','persisted candidate');
   const rows=await tx(db,['rows'],'readonly',t=>t.objectStore('rows').getAll(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])));
   const stores=(name,names)=>names.map(s=>({name:s,rows:rows.filter(r=>r.database===name&&r.store===s).map(r=>[r.key,r.value])}));
   const n=stores(inventory.ACTIVITY_DB,['analyses','events','sessions']),r=stores(inventory.REPORT_DB,validation.REPORT_STORES),v=await validation.validateCoachReportRows(n,r);
   ck(v.summary.activities===3&&v.summary.reports===2&&v.summary.pendingReports===1&&v.summary.fitOriginals===2&&v.summary.associatedFits===1&&v.summary.pendingFits===1,'semantic verification');
   const a=r[0].rows.find(([k])=>k===linkedSha)[1].bytes,b=r[0].rows.find(([k])=>k===pendingSha)[1].bytes,x=fixtures.fitFixture(),y=fixtures.fitFixture({hr:131});
   ck(a.length===x.length&&b.length===y.length&&a.every((z,i)=>z===x[i])&&b.every((z,i)=>z===y[i]),'exact both original FITs');
   ck(v.reports.find(x=>x.id===fixtures.ID).sourceHead===head,'original source head');
   ck((await selected.listAllRecoveryCandidates({explicit:true})).length===2,'two persistent copies');
   ck((await inventory.inspectOrigin({explicit:true})).databases.every(x=>x.version===null),'no live DB after reopen');
   return {semantic:v.summary,offline:!navigator.onLine,associatedFitExact:true,pendingFitExact:true,noLiveDatabase:true}
  }finally{db.close()}
 },{id:restored.id,head:source.head,linkedSha:source.linkedSha,pendingSha:source.pendingSha});
 assert.ok(source.offline&&restored.offline&&reopened.offline);
 const {old,files,receipt,...summary}=source;report={schema:'R32X-report-backup-v5-browser-v1',source:summary,restored,reopened,androidValidated:false,realUserDatabaseOpened:false,liveRestorePerformed:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfilesRemoved:true}));

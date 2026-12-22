// Test-only: real downloads and independent persistent Chromium profiles.
// No real Android data, no production URLs, no operational restore.
import http from 'node:http';
import path from 'node:path';
import {readFile,mkdtemp,mkdir,copyFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),outside=[],temp=await mkdtemp(path.join(tmpdir(),'ccai-r33d-'));let ctx,origin;
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><meta charset="utf-8"><title>R33D fixture</title><input type="file" id="files" multiple>');return}
 const file=path.resolve(root,'.'+u.pathname);if(u.search||!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');
 res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic R33D continuity test only';
const sha=async file=>createHash('sha256').update(await readFile(file)).digest('hex');
async function launch(profile){
 ctx=await chromium.launchPersistentContext(path.join(temp,profile),{headless:true,viewport:{width:360,height:740},acceptDownloads:true,args:['--no-sandbox'],serviceWorkers:'block',...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const p=ctx.pages()[0]||await ctx.newPage();await p.goto(origin);
 await p.evaluate(async()=>{
  window.api={v6:await import('/origin-backup/snapshot-v6.mjs'),inventory:await import('/origin-backup/inventory-v6.mjs'),receipt:await import('/origin-backup/saved-copy-v6.mjs'),selected:await import('/origin-backup/selected-restore-v6.mjs'),guard:await import('/origin-backup/second-profile-preflight-r33d.mjs'),record:await import('/origin-backup/record-v3.mjs'),fixtures:await import('/native-activity/r32ac/fixtures.mjs'),nativeFixtures:await import('/native-activity/r32x/fixtures.mjs')};
  window.ck=(b,m)=>{if(!b)throw Error(m)};
  window.request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  window.tx=async(db,stores,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,mode);let value;try{value=fn(t)}catch(e){t.abort();no(e);return}t.oncomplete=()=>ok(value?.result);t.onabort=()=>no(t.error??Error('abort'))});
  window.seed=async(name,schemas,stores)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{for(const s of schemas){const t=r.result.createObjectStore(s.name);for(const i of s.indexes??[])t.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}};const db=await request(r);try{await tx(db,schemas.map(s=>s.name),'readwrite',t=>{for(const s of stores)for(const [k,v] of s.rows)t.objectStore(s.name).add(v,k)})}finally{db.close()}};
  window.digest=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
  window.consent={explicit:true,atRest:true,separateProfileDeclared:true,idleConfirmed:true};
  window.capture=()=>api.v6.captureSnapshot({explicit:true,idleConfirmed:true});
  window.assertNoLive=async()=>{const ns=await indexedDB.databases();ck(ns.length===1&&ns[0].name===api.inventory.STAGING&&localStorage.length===0,'live or unexpected target data');const spool=await (await navigator.storage.getDirectory()).getDirectoryHandle('cyclocoach-volume-spool-v1');for await(const _ of spool.entries())throw Error('temporary clear spool remains')};
 });await ctx.setOffline(true);return p;
}
async function close(){await ctx?.close();ctx=null}
try{
 const from=path.join(temp,'downloaded'),to=path.join(temp,'transferred');await mkdir(from);await mkdir(to);
 let p=await launch('source-profile-normal');
 const source=await p.evaluate(async()=>{
  const {inventory,fixtures,nativeFixtures,record,v6,guard}=api,x=await fixtures.contextFixture();
  await seed('CycloCoach',[{name:'rides'},{name:'settings'}],[{name:'rides',rows:[['fictional-ride',{synthetic:true,blob:new Blob([Uint8Array.of(1,2,3)])}]]},{name:'settings',rows:[['fixture-setting',{value:'fictional-settings'}]]}]);
  await seed(inventory.ACTIVITY_DB,nativeFixtures.nativeSchemas(),x.native);await seed(inventory.REPORT_DB,nativeFixtures.reportSchemas(),x.reports);await seed(inventory.ROUTE_DB,fixtures.contextSchemas(),x.contexts);
  localStorage.setItem(inventory.LOCAL_KEYS[0],'synthetic R33D local setting');
  ck((await guard.inspectSecondProfileTarget(consent)).status==='TARGET-NOT-EMPTY','source rejected as target');
  const snap=await capture(),rows=[];let manifestHash;
  await v6.parseSnapshot(snap.blob,{onManifest:async(m,raw)=>{manifestHash=await digest(raw)},onRecord:async(r,raw)=>rows.push({ordinal:r.ordinal,database:r.database,store:r.store,sha256:await digest(raw)})});
  ck(rows.length===snap.manifest.rowCount,'source all rows');
  return {snapshotHash:await digest(snap.blob),manifestHash,rows,databases:snap.manifest.databases.filter(d=>d.version!==null).length,localKeys:snap.manifest.local.filter(x=>x.present).length};
 });
 await p.evaluate(pass=>{window.iterator=api.receipt.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144})},pass);
 const files=[];let receipt=null;
 for(let i=0;;i++){
  assert.ok(i<60,'unexpected number of volumes');const n=await p.evaluate(async()=>{const r=await iterator.next();if(r.done)return {done:true};const v=r.value;ck(v.proof.localReadbackVerified,'generator readback');window.url=URL.createObjectURL(v.file);return {done:false,name:v.file.name,final:v.final,receipt:v.receipt}});
  if(n.done)break;
  const dl=p.waitForEvent('download');await p.evaluate(name=>{const a=document.createElement('a');a.href=window.url;a.download=name;document.body.append(a);a.click();a.remove()},n.name);
  const event=await dl,f=path.join(from,'volume-'+String(i).padStart(3,'0')+'.ccav');await event.saveAs(f);await event.delete();await p.evaluate(()=>{URL.revokeObjectURL(window.url);window.url=null});
  files.push(f);if(n.final)receipt=n.receipt;
 }
 assert.equal(receipt.format,'CCAI-origin-snapshot-v6');assert.equal(files.length,receipt.volumeCount+1);
 // Source user-equivalent file reselection, not just generated memory.
 await p.locator('#files').setInputFiles(files);
 const sourceVerified=await p.evaluate(async({receipt,pass,expected})=>{
  const r=await api.receipt.verifySavedOriginVolumes([...document.querySelector('#files').files],pass,{explicit:true,receipt});
  ck(r.exactGeneratedSetVerified&&r.selectedFilesVerified&&r.temporaryRemoved&&!r.candidateCreated&&r.rows===expected,'source saved copy verified');
  ck(!((await indexedDB.databases()).some(x=>x.name===api.inventory.STAGING)),'source staging created');return {rows:r.rows,databases:r.databases,verified:true};
 },{receipt,pass,expected:source.rows.length});
 const encrypted=[];for(const f of files){const dest=path.join(to,path.basename(f));await copyFile(f,dest);assert.equal(await sha(f),await sha(dest));assert.equal((await stat(f)).size,(await stat(dest)).size);encrypted.push(dest)}
 await close();
 p=await launch('target-profile-normal');
 await p.locator('#files').setInputFiles(encrypted.slice().reverse());
 const restore=await p.evaluate(async({receipt,pass,source})=>{
  const {guard,selected}=api;const files=[...document.querySelector('#files').files];
  ck((await guard.inspectSecondProfileTarget(consent)).empty,'target not empty');
  const v=await api.receipt.verifySavedOriginVolumes(files,pass,{explicit:true,receipt});
  ck(v.exactGeneratedSetVerified&&v.selectedFilesVerified&&v.format==='CCAI-origin-snapshot-v6'&&v.rows===source.rows.length&&v.databases===source.databases&&!v.candidateCreated,'target transfer verified');
  ck((await guard.inspectSecondProfileTarget(consent)).empty,'target changed on verification');
  const copy=await selected.restoreSelectedOriginVolumes(files,pass,{explicit:true,isolatedConfirmed:true});
  ck(copy.format===v.format&&copy.status==='VERIFIED'&&copy.verifiedAfterTemporaryRemoval&&copy.rows===source.rows.length&&!copy.liveRestorePerformed&&!copy.activationAuthorized,'isolated copy proof');
  ck(!(await guard.inspectSecondProfileTarget(consent)).empty,'reuse of target must block');
  await assertNoLive();return {id:copy.id,rows:copy.rows,databases:copy.databases,receiptMatched:true,temporaryRemoved:true};
 },{receipt,pass,source});
 await close();
 // Remove only synthetic transfer copies from the test directory; retain verified originals.
 for(const f of encrypted)await rm(f);
 p=await launch('target-profile-normal');
 const after=await p.evaluate(async({source,restore})=>{
  await assertNoLive();
  const {inventory,record}=api,db=await request(indexedDB.open(inventory.STAGING));
  try{
   const candidate=await tx(db,['candidates'],'readonly',t=>t.objectStore('candidates').get(restore.id));ck(candidate.status==='VERIFIED','persisted candidate');
   ck(await digest(record.encodeRecord(candidate.manifest))===source.manifestHash,'manifest after restart');
   const all=await tx(db,['rows'],'readonly',t=>t.objectStore('rows').getAll(IDBKeyRange.bound([restore.id,0],[restore.id,Number.MAX_SAFE_INTEGER])));
   ck(all.length===source.rows.length,'row count after restart');let checked=0;
   for(const [i,r] of all.entries()){const e=source.rows[i];ck(r.ordinal===e.ordinal&&r.database===e.database&&r.store===e.store&&await digest(record.encodeRecord([r.key,r.value]))===e.sha256,'row after restart '+i);checked++}
   return {allRowsVerified:checked,manifestVerified:true,settingsPreserved:candidate.manifest.local.filter(x=>x.present).length===source.localKeys,noLiveData:true,offline:!navigator.onLine};
  }finally{db.close()}
 },{source,restore});
 await close();
 p=await launch('source-profile-normal');
 const sourceAfter=await p.evaluate(async expected=>{
  const s=await capture();ck(await digest(s.blob)===expected,'source changed after target restoration');
  ck(!(await indexedDB.databases()).some(x=>x.name===api.inventory.STAGING),'source staging created');
  return {snapshotIdentical:true,noStagingOnSource:true,offline:!navigator.onLine};
 },source.snapshotHash);
 await close();assert.deepEqual(outside,[]);
 assert.equal(after.allRowsVerified,source.rows.length);
 console.log(JSON.stringify({status:'R33D-SYNTHETIC-CONTINUITY-OK',source:{rows:source.rows.length,databases:source.databases,localKeys:source.localKeys,...sourceVerified},encryptedFiles:files.length,encryptedTransfersByteIdentical:true,restore:{rows:restore.rows,databases:restore.databases,receiptMatched:restore.receiptMatched,temporaryRemoved:restore.temporaryRemoved},after,sourceAfter,externalRequests:outside.length,androidReal:false,liveRestore:false,activationAuthorized:false}));
}finally{await close();await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}

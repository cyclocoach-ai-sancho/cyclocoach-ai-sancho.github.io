// Fabricated old/new phones represented by independent normal Chromium profiles.
// The current phone is never erased. No real data, real device or admission.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'ccai-r33e-'));let ctx,origin;const outside=[];
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R33E fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(u.search||!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');
 res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic R33E backup test';
async function launch(profile){
 ctx=await chromium.launchPersistentContext(path.join(dir,profile),{headless:true,args:['--no-sandbox'],serviceWorkers:'block',...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});
 const p=ctx.pages()[0]||await ctx.newPage();await p.goto(origin);
 await p.evaluate(async()=>{
  window.api={migration:await import('/supplement/migration-v6-r33e.mjs'),v6:await import('/origin-backup/snapshot-v6.mjs'),inventory:await import('/origin-backup/inventory-v6.mjs'),receipt:await import('/origin-backup/saved-copy-v6.mjs'),guard:await import('/origin-backup/second-profile-preflight-r33d.mjs')};
  window.sourceOptions={explicit:true,atRest:true,idleConfirmed:true};window.targetOptions={...sourceOptions,newPhoneDeclared:true,sourceBackupPreserved:true};
  window.ck=(b,m)=>{if(!b)throw Error(m)};window.refuse=async(fn,label)=>{try{await fn()}catch{return true}throw Error(label)};
  window.request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  window.tx=async(db,stores,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,mode);let value;try{value=fn(t)}catch(e){t.abort();no(e);return}t.oncomplete=()=>ok(value?.result);t.onabort=()=>no(t.error??Error('abort'))});
  window.captureHash=async()=>{const {blob}=await api.v6.captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')};
  window.toFiles=a=>a.map((x,i)=>new File([Uint8Array.from(x)],'transferred-'+i+'.ccav'));
 });await ctx.setOffline(true);return p
}
async function close(){await ctx?.close();ctx=null}
try{
 let p=await launch('original-phone-fixture');
 const source=await p.evaluate(async pass=>{
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides');r.result.createObjectStore('settings')};
  const db=await request(r);try{await tx(db,['rides','settings'],'readwrite',t=>{t.objectStore('rides').add({fixture:true,bytes:new Blob([Uint8Array.of(4,5,6)])},'ride');t.objectStore('settings').add({fixture:true,value:12},'setting')})}finally{db.close()}
  localStorage.setItem(api.inventory.LOCAL_KEYS[0],'synthetic migration settings');
  const hash=await captureHash(),files=[];let original;
  for await(const v of api.receipt.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144})){files.push(Array.from(new Uint8Array(await v.file.arrayBuffer())));if(v.final)original=v.receipt}
  const selected=toFiles(files).reverse();
  const proof=await api.migration.makeMigrationReceipt(selected,pass,{...sourceOptions,originalExportReceipt:original});
  const noOriginal=await api.migration.makeMigrationReceipt(selected,pass,sourceOptions);
  ck(proof.receipt.originalExportReceiptVerified&&proof.originExportIdentityVerified&&!noOriginal.receipt.originalExportReceiptVerified&&!noOriginal.originExportIdentityVerified&&noOriginal.selectedSavedSetVerified,'receipt provenance');
  ck(proof.receipt.closingFingerprint===noOriginal.receipt.closingFingerprint&&proof.receipt.rows===2,'same set');
  ck(await refuse(()=>api.migration.makeMigrationReceipt(selected,pass,{...sourceOptions,originalExportReceipt:{...original,closingFingerprint:'0'.repeat(64)}}),'false original receipt accepted'),'false original refused');
  ck(await refuse(()=>api.migration.verifyMigrationTarget(selected,pass,proof.receipt,targetOptions),'source accepted as new phone'),'source rejected');
  ck(await captureHash()===hash,'source changed');return {files,portable:JSON.stringify(noOriginal.receipt),originalMatched:true,derivedDoesNotClaimOriginal:true,sourceHash:hash};
 },pass);await close();
 p=await launch('future-phone-fixture');
 const target=await p.evaluate(async({source,pass})=>{
  const files=toFiles(source.files),receipt=JSON.parse(source.portable);
  ck(await refuse(()=>api.migration.verifyMigrationTarget(files,pass,{...receipt,closingFingerprint:'f'.repeat(64)},targetOptions),'wrong receipt'),'wrong receipt rejected');
  ck(await refuse(()=>api.migration.verifyMigrationTarget(files.slice(0,-1),pass,receipt,targetOptions),'missing volume'),'missing refused');
  const v=await api.migration.verifyMigrationTarget(files,pass,receipt,targetOptions);ck(v.targetEmptyObserved&&v.selectedSetMatchesReceipt&&!v.candidateCreated,'target verified without write');
  ck(await refuse(()=>api.migration.restoreMigrationCopy(files,pass,receipt,targetOptions),'no explicit isolated copy'),'copy consent required');
  const copy=await api.migration.restoreMigrationCopy(files,pass,receipt,{...targetOptions,isolatedCopyConfirmed:true});
  ck(copy.isolatedCopyVerified&&copy.receiptMatched&&!copy.restartVerified&&!copy.liveRestorePerformed&&!copy.activationAuthorized,'isolated copy');
  ck(await refuse(()=>api.migration.restoreMigrationCopy(files,pass,receipt,{...targetOptions,isolatedCopyConfirmed:true}),'second restoration on nonempty'),'repeat blocked');
  return {id:copy.id,rows:copy.rows,databases:copy.databases,noLiveData:(await indexedDB.databases()).length===1&&localStorage.length===0};
 },{source,pass});await close();
 p=await launch('future-phone-fixture');
 const re=await p.evaluate(async({source,target,pass})=>{
  const files=toFiles(source.files),receipt=JSON.parse(source.portable);
  const proof=await api.migration.rereadMigrationCopy(files,pass,receipt,target.id,{...targetOptions,restartDeclared:true});
  ck(proof.allRowsVerified===target.rows&&proof.manifestVerified&&proof.temporaryRemoved&&proof.restartDeclared&&!proof.restartIndependentlyProven&&!proof.liveRestorePerformed,'after restart');
  // Negative test, exclusively in this fabricated candidate: the status alone
  // is insufficient to pass if a persisted row is changed after restart.
  const db=await request(indexedDB.open(api.inventory.STAGING));try{
   const row=await tx(db,['rows'],'readonly',t=>t.objectStore('rows').get([target.id,0]));
   await tx(db,['rows'],'readwrite',t=>t.objectStore('rows').put({...row,value:{fabricatedAlteration:true}},[target.id,0]));
  }finally{db.close()}
  ck(await refuse(()=>api.migration.rereadMigrationCopy(files,pass,receipt,target.id,targetOptions),'altered persisted row accepted'),'tampering refused');
  return {...proof,alteredRowRefused:true,noOperationalDatabase:(await indexedDB.databases()).every(d=>d.name===api.inventory.STAGING)&&localStorage.length===0};
 },{source,target,pass});await close();
 p=await launch('original-phone-fixture');const originalUnchanged=await p.evaluate(async hash=>await captureHash()===hash,source.sourceHash);assert.equal(originalUnchanged,true);await close();
 assert.deepEqual(outside,[]);assert.ok(target.noLiveData&&re.noOperationalDatabase);
 console.log(JSON.stringify({status:'R33E-MIGRATION-CORE-OK',originalMatched:source.originalMatched,derivedDoesNotClaimOriginal:source.derivedDoesNotClaimOriginal,rows:target.rows,databases:target.databases,afterRestart:re,originalUnchanged,externalRequests:outside.length,androidReal:false,activationAuthorized:false}));
}finally{await close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

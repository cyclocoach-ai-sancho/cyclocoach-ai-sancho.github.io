// Fabricated archive; R33I ticket loss — two fabricated normal Chromium profiles.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'ccai-r33i-')),outside=[];let ctx,origin;

const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Fixture R33I</title>');return}
 if(u.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!(/\.(mjs|html)$/.test(file)))throw Error('not found');
 res.writeHead(200,{'Content-Type':file.endsWith('.mjs')?'text/javascript':'text/html','Cache-Control':'no-store'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic R33I backup test';
async function launch(profile){
 ctx=await chromium.launchPersistentContext(path.join(dir,profile),{headless:true,args:['--no-sandbox'],viewport:{width:360,height:800},acceptDownloads:true,...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'))outside.push(r.url())});
 return ctx.pages()[0]||await ctx.newPage();
}
async function close(){await ctx?.close();ctx=null}
async function load(p){
 await p.goto(origin);
 await p.evaluate(async()=>{
  window.api={migration:await import('/supplement/migration-v6-r33e.mjs'),relink:await import('/supplement/migration-relink-r33i.mjs'),v6:await import('/origin-backup/snapshot-v6.mjs'),inventory:await import('/origin-backup/inventory-v6.mjs'),receipt:await import('/origin-backup/saved-copy-v6.mjs')};
  window.sourceOptions={explicit:true,atRest:true,idleConfirmed:true};window.targetOptions={...sourceOptions,newPhoneDeclared:true,sourceBackupPreserved:true};
  window.ck=(b,m)=>{if(!b)throw Error(m)};window.refuse=async(fn,pattern)=>{try{await fn()}catch(e){if(pattern&&!String(e.message).includes(pattern))throw e;return true}throw Error('unexpected acceptance')};
  window.request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  window.tx=async(db,stores,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,mode);let value;try{value=fn(t)}catch(e){t.abort();no(e);return}t.oncomplete=()=>ok(value?.result);t.onabort=()=>no(t.error??Error('abort'))});
  window.captureHash=async()=>{const {blob}=await api.v6.captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')};
  window.toFiles=a=>a.map((x,i)=>new File([Uint8Array.from(x)],'transferred-'+i+'.ccav'));
 });await ctx.setOffline(true);
}
try{
 let p=await launch('original-phone-fixture');await load(p);
 const source=await p.evaluate(async pass=>{
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides');r.result.createObjectStore('settings')};
  const db=await request(r);try{await tx(db,['rides','settings'],'readwrite',t=>{t.objectStore('rides').add({fixture:true,bytes:new Blob([Uint8Array.of(4,5,6)])},'ride');t.objectStore('settings').add({fixture:true,value:12},'setting')})}finally{db.close()}
  localStorage.setItem(api.inventory.LOCAL_KEYS[0],'synthetic migration settings');
  const hash=await captureHash(),files=[],blobs=[];let original;
  for await(const v of api.receipt.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144})){files.push(Array.from(new Uint8Array(await v.file.arrayBuffer())));blobs.push(v.file);if(v.final)original=v.receipt}
  const portable=(await api.migration.makeMigrationReceipt(blobs,pass,{...sourceOptions,originalExportReceipt:original})).receipt;
  await refuse(()=>api.relink.relinkMigrationCopy(blobs,pass,portable,targetOptions),'CIBLE-AVEC-DONNEES');
  ck(await captureHash()===hash,'source changed');return {files,portable,hash};
 },pass);await close();
 p=await launch('future-phone-fixture');await load(p);
 const candidate=await p.evaluate(async({source,pass})=>{
  const files=toFiles(source.files);
  await refuse(()=>api.relink.relinkMigrationCopy(files,pass,source.portable,targetOptions),'CIBLE-AVEC-DONNEES');ck((await indexedDB.databases()).length===0,'staging created by relink');
  const r=await api.migration.restoreMigrationCopy(files,pass,source.portable,{...targetOptions,isolatedCopyConfirmed:true});ck(r.isolatedCopyVerified&&r.liveRestorePerformed===false,'fixture creation');return {id:r.id,rows:r.rows};
 },{source,pass});await close();
 p=await launch('future-phone-fixture');await load(p);
 const result=await p.evaluate(async({source,candidate,pass})=>{
  const files=toFiles(source.files),receipt=source.portable;
  const r=await api.relink.relinkMigrationCopy(files,pass,receipt,{...targetOptions,restartDeclared:true});
  ck(r.status==='COPIE-RELIEE-ET-RELUE'&&r.ticketRequired===false&&r.allRowsVerified===candidate.rows&&r.manifestVerified&&r.restartDeclared&&!r.restartIndependentlyProven&&!r.candidateCreated&&!r.activationAuthorized,'relink proof');
  ck(!('candidateId' in r)&&!('id' in r),'unverified id leaked');
  await refuse(()=>api.relink.relinkMigrationCopy(files,pass,{...receipt,closingFingerprint:'0'.repeat(64)},targetOptions),'RECU-MIGRATION-DIFFERENT');
  // Synthetic only: an extra candidate key makes selection ambiguous.
  const db=await request(indexedDB.open(api.inventory.STAGING));const extra='11111111-1111-4111-8111-111111111111';
  try{
   await tx(db,['candidates'],'readwrite',t=>t.objectStore('candidates').put({fixture:true},extra));
   await refuse(()=>api.relink.relinkMigrationCopy(files,pass,receipt,targetOptions),'CANDIDAT-NON-UNIQUE');
   await tx(db,['candidates'],'readwrite',t=>t.objectStore('candidates').delete(extra));
   const row=await tx(db,['rows'],'readonly',t=>t.objectStore('rows').get([candidate.id,0]));
   await tx(db,['rows'],'readwrite',t=>t.objectStore('rows').put({...row,value:{fabricatedAlteration:true}},[candidate.id,0]));
  }finally{db.close()}
  await refuse(()=>api.relink.relinkMigrationCopy(files,pass,receipt,targetOptions));
  ck((await indexedDB.databases()).every(d=>d.name===api.inventory.STAGING)&&localStorage.length===0,'operational storage');
  return {...r,wrongReceiptRefused:true,ambiguousCandidateRefused:true,alteredRowRefused:true};
 },{source,candidate,pass});await close();
 p=await launch('original-phone-fixture');await load(p);const unchanged=await p.evaluate(async h=>await captureHash()===h,source.hash);assert.equal(unchanged,true);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R33I-RELINK-OK',sourceUnchanged:unchanged,emptyTargetRefused:true,offline:true,proof:result,externalRequests:outside.length,androidReal:false}));
}finally{await close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

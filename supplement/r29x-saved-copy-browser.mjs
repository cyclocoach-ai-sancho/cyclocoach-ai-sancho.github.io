// Isolated synthetic browser. Save encrypted downloads to disk, reopen via file picker.
// Never access user files or modify an operational origin.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm,stat} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'r29x-downloads-')),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Fixture only</title><input id="files" type="file" multiple>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,report;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'}),page=await context.newPage();
 const load=async()=>{await context.setOffline(false);await page.goto(origin);await page.evaluate(async()=>{window.api={...await import('/origin-backup/saved-copy-v1.mjs'),v1:await import('/origin-backup/snapshot-v1.mjs'),v2:await import('/origin-backup/snapshot-v2.mjs'),v3:await import('/origin-backup/snapshot-v3.mjs')}});await context.setOffline(true)};
 await load();
 await page.evaluate(async()=>{const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides').add({fit:new Uint8Array(90000).fill(17).buffer},'fixture');r.result.createObjectStore('settings').add({text:'fiction'},'fixture')};await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});window.pass='synthetic secret only';window.iterator=window.api.exportWithReceipt(window.pass,window.pass,{explicit:true,idleConfirmed:true,volumeBytes:65536})});
 const paths=[];let receipt=null;
 for(let i=0;i<20;i++){
  const result=await page.evaluate(async()=>{const x=await window.iterator.next();if(x.done)return {done:true};const v=x.value;window.part=v.file;return {done:false,final:v.final,receipt:v.receipt,downloadVerified:v.downloadVerified,size:v.file.size}});
  if(result.done)throw Error('missing finish');if(result.downloadVerified||(!result.final&&result.receipt!==null))throw Error('premature proof');
  const pending=page.waitForEvent('download');await page.evaluate(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(window.part);a.download='fixture.ccav';document.body.append(a);a.click();a.remove()});const dl=await pending,target=path.join(dir,'renamed-'+i+'.bin');await dl.saveAs(target);if((await stat(target)).size!==result.size)throw Error('disk size');paths.push(target);
  if(result.final){receipt=result.receipt;break}
 }
 if(!receipt||paths.length!==receipt.volumeCount+1)throw Error('receipt count');
 // Fresh document: only the encrypted files on disk and non-secret receipt survive.
 await load();await page.locator('#files').setInputFiles(paths.slice().reverse());
 report=await page.evaluate(async receipt=>{
  const pass='synthetic secret only',files=[...document.querySelector('#files').files],checks=[],ck=(b,m)=>{if(!b)throw Error(m)};
  const mark=x=>{checks.push(x);console.log('fixture: '+x)},verify=(f=files,p=pass,o={})=>window.api.verifySavedOriginVolumes(f,p,{explicit:true,receipt,...o});
  const refuse=async(fn,label)=>{try{await fn();throw Error('unexpected-success')}catch(e){ck(e.message!=='unexpected-success',label);mark(label)}};
  const fingerprintBefore=JSON.stringify(await indexedDB.databases()),proof=await verify();
  ck(proof.format==='CCAI-origin-snapshot-v3'&&proof.rows===2&&proof.selectedFilesVerified&&proof.exactGeneratedSetVerified&&proof.temporaryRemoved&&!proof.storageLocationVerified&&!proof.externalBackupVerified&&!proof.candidateCreated,'disk-proof');mark('downloaded-reselected-after-reload');
  const independent=await verify(files,pass,{receipt:null});ck(independent.selectedFilesVerified&&!independent.exactGeneratedSetVerified,'independent');mark('independent-check-without-receipt');
  await refuse(()=>verify(files,'other secret phrase'),'wrong-secret');await refuse(()=>verify(files.slice(1)),'missing-volume');await refuse(()=>verify([...files,files[0]]),'duplicate-volume');
  const last=files[0],tail=new Uint8Array(await last.slice(-1).arrayBuffer());tail[0]^=1;await refuse(()=>verify([new Blob([last.slice(0,-1),tail]),...files.slice(1)]),'altered-closing');
  await refuse(()=>verify(files,pass,{receipt:{...receipt,closingFingerprint:'0'.repeat(64)}}),'receipt-mismatch');
  const ctl=new AbortController();await refuse(()=>verify(files,pass,{signal:ctl.signal,progress:(_n,_t,kind)=>{if(kind==='dechiffrement')ctl.abort()}}),'cancel-no-proof');
  async function collect(api){const out=[];for await(const v of api.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536}))out.push(v.file);return out}
  const a=await collect(window.api.v1),b=await collect(window.api.v2),c=await collect(window.api.v3);
  for(const [old,f] of [['v1',a],['v2',b]]){const r=await verify(f.reverse(),pass,{receipt:null});ck(r.format==='CCAI-origin-snapshot-'+old&&r.rows===2,'legacy-selected');mark(old+'-automatically-recognized')}
  await refuse(()=>verify(c),'different-complete-archive-same-secret');await refuse(()=>verify([c[0],...files.slice(0,-1)]),'mixed-sets');
  ck(JSON.stringify(await indexedDB.databases())===fingerprintBefore,'no-created-db');mark('no-source-or-candidate-write');
  const root=await navigator.storage.getDirectory(),spool=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');for await(const _ of spool.entries())throw Error('temporary residue');mark('temporary-spool-empty');
  return {checks,selectedDiskFiles:files.length,offline:!navigator.onLine,format:proof.format,exactGeneratedSetVerified:proof.exactGeneratedSetVerified,temporaryRemoved:proof.temporaryRemoved,candidateCreated:false,liveRestorePerformed:false,androidValidated:false,activationAuthorized:false};
 },receipt);
 if(!report.offline||!report.exactGeneratedSetVerified)throw Error('bad proof');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
console.log(JSON.stringify({schema:'R29X-synthetic-saved-copy-v1',...report,fixtureDownloadsRemoved:true}));

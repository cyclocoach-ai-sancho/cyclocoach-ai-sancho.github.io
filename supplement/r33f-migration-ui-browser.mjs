// Fabricated archives on two independent Chromium profiles in CI ONLY.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'ccai-r33f-')),outside=[];let ctx,origin;
const bank='/origin-backup/banc-r33f/index.html',pass='synthetic R33F backup test';
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>R33F fixture</title>');return}
 if(u.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
 const file=path.resolve(root,'.'+u.pathname);if(u.search||!file.startsWith(root+path.sep)||! /\.(mjs|html)$/.test(file))throw Error('not found');
 res.writeHead(200,{'Content-Type':file.endsWith('.mjs')?'text/javascript':'text/html','Cache-Control':'no-store'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
async function launch(profile,offline=false){
 ctx=await chromium.launchPersistentContext(path.join(dir,profile),{headless:true,args:['--no-sandbox'],viewport:{width:360,height:740},acceptDownloads:true,...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'))outside.push(r.url())});
 if(offline)await ctx.setOffline(true);
 const p=ctx.pages()[0]||await ctx.newPage();p.setDefaultTimeout(120000);return p
}
async function close(){await ctx?.close();ctx=null}
async function wait(p,s){
 try{await p.waitForFunction(s=>document.getElementById('result')?.textContent==='R33F · '+s+' · NON-ACTIVE',s,{timeout:120000})}
 catch(e){throw Error('Expected '+s+'; observed '+await p.locator('body').innerText(),{cause:e})}
}
async function boot(p,alreadyCached=false){
 await p.goto(origin+bank);
 if(!alreadyCached){await wait(p,'CACHE-A-PREPARER');await p.locator('#go').click()}
 await wait(p,'MENU');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await ctx.setOffline(true)
}
async function select(p,mode,expected='SELECTION'){
 await p.locator('#mode').selectOption(mode);await p.locator('#idle').check();
 if(mode!=='source'){await p.locator('#newPhone').check();await p.locator('#preserved').check()}
 await p.locator('#go').click();await wait(p,expected)
}
async function inputs(p,files,receipt=null){
 await p.locator('#files').setInputFiles(files.map((bytes,i)=>({name:'fixture-'+i+'.ccav',mimeType:'application/octet-stream',buffer:Buffer.from(bytes)})));
 await p.waitForFunction(n=>document.getElementById('fileCount').textContent.startsWith(n+' fichier(s)')&&!document.getElementById('selection').hidden,files.length);
 if(receipt){await p.locator('#receiptFile').setInputFiles({name:'recu.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(receipt))});await p.waitForFunction(()=>document.getElementById('receiptStatus').textContent.startsWith('Reçu lu.'))}
}
async function submit(p,status){await p.locator('#password').fill(pass);await p.locator('#go').click();await wait(p,status);assert.equal(await p.locator('#password').inputValue(),'')}
async function counts(p){return p.evaluate(async()=>({dbs:(await indexedDB.databases()).map(x=>x.name),keys:localStorage.length}))}
async function noTemp(p){return p.evaluate(async()=>{const root=await navigator.storage.getDirectory();for(const [outer,inner] of [['ccai-r33f-encrypted-intake-v1','cyclocoach-r31g-encrypted-intake-v1'],['ccai-r33f-clear-spool-v1','cyclocoach-volume-spool-v1']]){try{const d=await (await root.getDirectoryHandle(outer)).getDirectoryHandle(inner);for await(const _ of d.entries())return false}catch(e){if(e.name!=='NotFoundError')throw e}}return true})}
async function fixture(p,seed=false){
 await p.goto(origin+'/');return p.evaluate(async({seed,pass})=>{
  const v6=await import('/origin-backup/snapshot-v6.mjs'),inventory=await import('/origin-backup/inventory-v6.mjs'),receipt=await import('/origin-backup/saved-copy-v6.mjs');
  if(seed){
   const req=indexedDB.open('CycloCoach',1);req.onupgradeneeded=()=>{req.result.createObjectStore('rides');req.result.createObjectStore('settings')};
   const db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
   try{await new Promise((ok,no)=>{const t=db.transaction(['rides','settings'],'readwrite');t.objectStore('rides').add({fixture:true,bytes:new Blob([Uint8Array.of(4,5,6)])},'ride');t.objectStore('settings').add({fixture:true,value:12},'setting');t.oncomplete=ok;t.onabort=()=>no(t.error)})}finally{db.close()}
   localStorage.setItem(inventory.LOCAL_KEYS[0],'synthetic migration settings');
  }
  const {blob}=await v6.captureSnapshot({explicit:true,idleConfirmed:true});
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');const files=[];
  if(seed)for await(const v of receipt.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144}))files.push(Array.from(new Uint8Array(await v.file.arrayBuffer())));
  return {hash,files}
 },{seed,pass})
}
try{
 let p=await launch('source');const source=await fixture(p,true);await boot(p);
 await select(p,'source');await inputs(p,source.files);await submit(p,'SOURCE-VERIFIEE');
 assert.equal(await noTemp(p),true);assert.deepEqual(await counts(p),{dbs:['CycloCoach'],keys:1});
 const downloaded=p.waitForEvent('download');await p.locator('#go').click();const dl=await downloaded;await wait(p,'RECU-DEMANDE');const dest=path.join(dir,'receipt.json');await dl.saveAs(dest);
 const portable=JSON.parse(await readFile(dest,'utf8'));assert.equal(portable.rows,2);assert.equal(portable.databases,1);assert.equal(portable.originalExportReceiptVerified,false);assert.equal(Object.keys(portable).length,8);
 await p.locator('#go').click();await wait(p,'MENU');await select(p,'target','CONTROLE-REFUSE');assert.match(await p.locator('#info').textContent(),/CIBLE-NON-VIDE/);
 assert.deepEqual(await counts(p),{dbs:['CycloCoach'],keys:1});await close();
 p=await launch('target');await boot(p);await select(p,'target');await inputs(p,source.files,{...portable,closingFingerprint:'f'.repeat(64)});await submit(p,'CONTROLE-REFUSE');assert.deepEqual(await counts(p),{dbs:[],keys:0});assert.equal(await noTemp(p),true);
 await p.locator('#go').click();await wait(p,'MENU');await select(p,'target');await inputs(p,source.files,portable);await submit(p,'CIBLE-VERIFIEE');
 assert.deepEqual(await counts(p),{dbs:[],keys:0});
 await p.locator('#password').fill(pass);assert.equal(await p.locator('#go').isDisabled(),true);await p.locator('#isolated').check();await submit(p,'COPIE-ISOLEE-OK');
 const isolated=await counts(p);assert.deepEqual(isolated,{dbs:['cyclocoach-r32ac-restore-isolated-v6'],keys:0});assert.equal(await noTemp(p),true);
 await close();p=await launch('target',true);await boot(p,true);await select(p,'reread');await inputs(p,source.files,portable);
 await p.locator('#password').fill(pass);assert.equal(await p.locator('#go').isDisabled(),true);await p.locator('#restarted').check();await submit(p,'RELECTURE-OK');assert.match(await p.locator('#info').textContent(),/2 enregistrements et manifeste concordants/);
 assert.deepEqual(await counts(p),isolated);assert.equal(await noTemp(p),true);await close();
 p=await launch('source');const sourceAfter=await fixture(p);assert.equal(sourceAfter.hash,source.hash);await close();assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R33F-MIGRATION-UI-OK',resourcesOffline:true,sourceUnchanged:true,receiptDownloaded:true,wrongReceiptRefused:true,sourceAsTargetRefused:true,emptyBeforeCopy:true,isolatedRows:2,isolatedDatabases:1,afterBrowserRestart:true,temporaryFilesRemoved:true,externalRequests:0,androidReal:false,activationAuthorized:false}));
}finally{await close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

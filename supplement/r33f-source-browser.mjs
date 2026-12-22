// Fabricated archive; source UI on a populated normal Chromium profile.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'ccai-r33f-')),outside=[];let ctx,origin;
const entry='/native-activity/banc-r33f/index.html';
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Fixture R33F</title>');return}
 if(u.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!(/\.(mjs|html)$/.test(file)))throw Error('not found');
 res.writeHead(200,{'Content-Type':file.endsWith('.mjs')?'text/javascript':'text/html','Cache-Control':'no-store'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic R33F backup test';
try{
 ctx=await chromium.launchPersistentContext(dir,{headless:true,args:['--no-sandbox'],viewport:{width:360,height:800},acceptDownloads:true,...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'))outside.push(r.url())});
 const p=ctx.pages()[0]||await ctx.newPage();await p.goto(origin);
 const source=await p.evaluate(async pass=>{
  const v6=await import('/origin-backup/snapshot-v6.mjs'),receipt=await import('/origin-backup/saved-copy-v6.mjs'),inventory=await import('/origin-backup/inventory-v6.mjs');
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides');r.result.createObjectStore('settings')};
  const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  try{await new Promise((ok,no)=>{const tx=db.transaction(['rides','settings'],'readwrite');tx.objectStore('rides').add({fixture:true,bytes:new Blob([Uint8Array.of(4,5,6)])},'ride');tx.objectStore('settings').add({fixture:true,value:12},'setting');tx.oncomplete=ok;tx.onabort=()=>no(tx.error)})}finally{db.close()}
  localStorage.setItem(inventory.LOCAL_KEYS[0],'synthetic migration settings');
  const capture=async()=>{const {blob}=await v6.captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')};
  const hash=await capture(),files=[];let original;
  for await(const v of receipt.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144})){files.push(Array.from(new Uint8Array(await v.file.arrayBuffer())));if(v.final)original=v.receipt}
  return {hash,files,original};
 },pass);
 const status=async expected=>{await p.waitForFunction(x=>document.querySelector('#result')?.textContent.includes('· '+x+' ·'),expected,{timeout:90000});};
 const add=async indices=>{await p.locator('#files').setInputFiles(indices.map(i=>({name:'saved-'+i+'.ccav',mimeType:'application/octet-stream',buffer:Buffer.from(source.files[i])})));await status('SELECTION');};
 const enter=async()=>{await p.locator('#idle').check();assert.equal(await p.locator('#go').isDisabled(),true);await p.locator('#local').check();await p.locator('#go').click();await status('SELECTION')};
 await p.goto(origin+entry+'?x=1');await status('BANC-VERROUILLE');assert.equal(await p.locator('#go').isDisabled(),true);
 await p.goto(origin+entry);await status('CACHE-A-PREPARER');await p.locator('#go').click();await status('CONSENTEMENT');await ctx.setOffline(true);
 await p.reload();await status('CONSENTEMENT');await enter();
 const indices=source.files.map((_,i)=>i).reverse();
 await add(indices);assert.equal(await p.locator('#go').isDisabled(),true);
 await p.locator('#password').fill('incorrect-secret-fixture');await p.locator('#go').click();await p.waitForFunction(()=>document.querySelector('#info').textContent.includes('Contrôle non abouti'));await status('SELECTION');assert.equal(await p.locator('#password').inputValue(),'');
 await p.locator('#original').fill(JSON.stringify({...source.original,closingFingerprint:'0'.repeat(64)}));await p.locator('#password').fill(pass);await p.locator('#go').click();await p.waitForFunction(()=>document.querySelector('#info').textContent.includes('RECU-EXPORT-DIFFERENT'));await status('SELECTION');assert.equal(await p.locator('#password').inputValue(),'');
 await p.locator('#original').fill('');await p.locator('#password').fill(pass);await p.locator('#go').click();await status('SAUVEGARDE-RELUE');
 assert.match(await p.locator('#review').innerText(),/Non attestée/);assert.equal(await p.locator('#password').inputValue(),'');
 const download=p.waitForEvent('download');await p.locator('#go').click();const d=await download;await status('TELECHARGEMENT-DEMANDE');const derived=JSON.parse(await readFile(await d.path(),'utf8'));
 assert.equal(derived.originalExportReceiptVerified,false);assert.equal(derived.rows,2);assert.equal(derived.closingFingerprint,source.original.closingFingerprint);assert.equal(derived.volumeCount,source.original.volumeCount);
 await p.locator('#go').click();await status('CONSENTEMENT');await enter();await add(indices);
 await p.locator('#original').fill(JSON.stringify(source.original));await p.locator('#password').fill(pass);await p.locator('#go').click();await status('SAUVEGARDE-RELUE');
 const second=p.waitForEvent('download');await p.locator('#go').click();const d2=await second;const exact=JSON.parse(await readFile(await d2.path(),'utf8'));assert.equal(exact.originalExportReceiptVerified,true);assert.equal(exact.closingFingerprint,derived.closingFingerprint);
 const cleanup=await p.evaluate(async()=>{
  const root=await navigator.storage.getDirectory(),names=[];
  const base=await root.getDirectoryHandle('ccai-r33f-encrypted-intake-v1');
  const parent=await base.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1');
  for await(const [name] of parent.entries())names.push(name);
  return {names,databases:(await indexedDB.databases()).map(x=>x.name),localCount:localStorage.length}
 });assert.deepEqual(cleanup.names,[]);assert.deepEqual(cleanup.databases,['CycloCoach']);assert.equal(cleanup.localCount,1);
 await ctx.setOffline(false);await p.goto(origin);
 const finalHash=await p.evaluate(async()=>{const {captureSnapshot}=await import('/origin-backup/snapshot-v6.mjs');const {blob}=await captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')});
 assert.equal(finalHash,source.hash);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R33F-SOURCE-UI-OK',offline:true,derivedReceipt:!derived.originalExportReceiptVerified,originalReceipt:exact.originalExportReceiptVerified,rows:exact.rows,databases:exact.databases,sourceUnchanged:true,encryptedIntakeCleaned:true,downloadReadback:true,externalRequests:outside.length,androidReal:false,activationAuthorized:false}));
}finally{await ctx?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

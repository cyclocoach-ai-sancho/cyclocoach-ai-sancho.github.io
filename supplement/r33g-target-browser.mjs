// Fabricated archive; future target UI with two fabricated normal Chromium profiles.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'ccai-r33g-')),outside=[];let ctx,origin;
const entry='/native-activity/banc-r33g/index.html';
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Fixture R33G</title>');return}
 if(u.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!(/\.(mjs|html)$/.test(file)))throw Error('not found');
 res.writeHead(200,{'Content-Type':file.endsWith('.mjs')?'text/javascript':'text/html','Cache-Control':'no-store'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic R33G backup test';
async function launch(profile){
 ctx=await chromium.launchPersistentContext(path.join(dir,profile),{headless:true,args:['--no-sandbox'],viewport:{width:360,height:800},acceptDownloads:true,...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'))outside.push(r.url())});
 return ctx.pages()[0]||await ctx.newPage();
}
async function close(){await ctx?.close();ctx=null}
async function status(p,expected){await p.waitForFunction(x=>document.querySelector('#result')?.textContent.includes('· '+x+' ·'),expected,{timeout:90000});}
async function prepare(p){await p.goto(origin+entry);await status(p,'CACHE-A-PREPARER');await p.locator('#go').click();await status(p,'CONSENTEMENT');await ctx.setOffline(true);await p.reload();await status(p,'CONSENTEMENT')}
async function consent(p,mode,restart=false){
 await p.locator('#idle').check();await p.locator('#newPhone').check();await p.locator('#mode').selectOption(mode);assert.equal(await p.locator('#go').isDisabled(),true);
 await p.locator('#preserved').check();if(restart)await p.locator('#restart').check();await p.locator('#go').click();
}
async function add(p,source,document){
 await p.locator('#receiptFile').setInputFiles({name:'receipt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(document))});await status(p,'SELECTION');
 await p.locator('#files').setInputFiles(source.files.map((x,i)=>({name:'saved-'+i+'.ccav',mimeType:'application/octet-stream',buffer:Buffer.from(x)})).reverse());await status(p,'SELECTION');
}
try{
 let p=await launch('original-phone-fixture');await p.goto(origin);
 const source=await p.evaluate(async pass=>{
  const v6=await import('/origin-backup/snapshot-v6.mjs'),receipt=await import('/origin-backup/saved-copy-v6.mjs'),inventory=await import('/origin-backup/inventory-v6.mjs'),migration=await import('/supplement/migration-v6-r33e.mjs');
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides');r.result.createObjectStore('settings')};
  const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  try{await new Promise((ok,no)=>{const tx=db.transaction(['rides','settings'],'readwrite');tx.objectStore('rides').add({fixture:true,bytes:new Blob([Uint8Array.of(4,5,6)])},'ride');tx.objectStore('settings').add({fixture:true,value:12},'setting');tx.oncomplete=ok;tx.onabort=()=>no(tx.error)})}finally{db.close()}
  localStorage.setItem(inventory.LOCAL_KEYS[0],'synthetic migration settings');
  const capture=async()=>{const {blob}=await v6.captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')};
  const hash=await capture(),files=[],blobs=[];let original;
  for await(const v of receipt.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144})){files.push(Array.from(new Uint8Array(await v.file.arrayBuffer())));blobs.push(v.file);if(v.final)original=v.receipt}
  const portable=(await migration.makeMigrationReceipt(blobs,pass,{explicit:true,atRest:true,idleConfirmed:true,originalExportReceipt:original})).receipt;
  return {hash,files,portable};
 },pass);
 // Populated source refuses target before the encrypted intake is created.
 await prepare(p);await consent(p,'prepare');await status(p,'CIBLE-REFUSEE');assert.match(await p.locator('#info').innerText(),/CIBLE-NON-VIDE/);
 assert.equal(await p.locator('#filesPanel').isVisible(),false);await close();
 p=await launch('future-phone-fixture');await prepare(p);await consent(p,'prepare');await status(p,'SELECTION');
 await add(p,source,{...source.portable,closingFingerprint:'f'.repeat(64)});await p.locator('#password').fill(pass);await p.locator('#go').click();await p.waitForFunction(()=>document.querySelector('#info').textContent.includes('Contrôle non abouti'));await status(p,'SELECTION');assert.equal(await p.locator('#password').inputValue(),'');
 assert.deepEqual(await p.evaluate(()=>indexedDB.databases()),[]);
 await p.locator('#receiptFile').setInputFiles({name:'receipt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(source.portable))});await status(p,'SELECTION');await p.locator('#password').fill(pass);await p.locator('#go').click();await status(p,'COPIE-CONFIRMATION');
 assert.deepEqual(await p.evaluate(()=>indexedDB.databases()),[]);assert.equal(await p.locator('#password').inputValue(),'');assert.equal(await p.locator('#go').isDisabled(),true);
 await p.locator('#password').fill(pass);assert.equal(await p.locator('#go').isDisabled(),true);await p.locator('#isolated').check();await p.locator('#go').click();await status(p,'COPIE-ISOLEE-OK');
 const event=p.waitForEvent('download');await p.locator('#go').click();const d=await event;await status(p,'TELECHARGEMENT-DEMANDE');const ticket=JSON.parse(await readFile(await d.path(),'utf8'));assert.deepEqual(ticket.receipt,source.portable);
 const checkOnlyStaging=async p=>{const r=await p.evaluate(async()=>{const dbs=await indexedDB.databases();return {dbs,keys:localStorage.length}});assert.deepEqual(r.dbs,[{name:'cyclocoach-r32ac-restore-isolated-v6',version:1}]);assert.equal(r.keys,0)};
 await checkOnlyStaging(p);await close();
 // Reopen the same future fixture in a new persistent browser process.
 p=await launch('future-phone-fixture');await p.goto(origin+entry);await status(p,'CONSENTEMENT');await ctx.setOffline(true);
 await consent(p,'prepare');await status(p,'CIBLE-REFUSEE');await p.locator('#go').click();await status(p,'CONSENTEMENT');
 await consent(p,'reread',true);await status(p,'SELECTION');await add(p,source,ticket);
 await p.locator('#password').fill(pass);await p.locator('#go').click();await status(p,'RELECTURE-OK');assert.match(await p.locator('#info').innerText(),/Redémarrage déclaré, non prouvé/);
 await checkOnlyStaging(p);
 const cleanup=await p.evaluate(async()=>{const root=await navigator.storage.getDirectory(),names=[];const base=await root.getDirectoryHandle('ccai-r33g-encrypted-intake-v1'),parent=await base.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1');for await(const [name] of parent.entries())names.push(name);return names});
 assert.deepEqual(cleanup,[]);
 await close();p=await launch('original-phone-fixture');await p.goto(origin);
 const finalHash=await p.evaluate(async()=>{const {captureSnapshot}=await import('/origin-backup/snapshot-v6.mjs');const {blob}=await captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')});
 assert.equal(finalHash,source.hash);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R33G-TARGET-UI-OK',offline:true,populatedSourceRefused:true,wrongReceiptRefused:true,noWriteBeforeConfirmation:true,isolatedCopy:true,restartReread:true,repeatCopyRefused:true,rows:ticket.receipt.rows,databases:ticket.receipt.databases,sourceUnchanged:true,encryptedIntakeCleaned:true,downloadReadback:true,externalRequests:outside.length,androidReal:false,activationAuthorized:false}));
}finally{await close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

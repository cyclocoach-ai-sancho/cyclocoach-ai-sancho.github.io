// Fabricated archive; R33J recovery UI — two fabricated normal Chromium profiles.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'ccai-r33j-')),outside=[];let ctx,origin;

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
const entry='/native-activity/banc-r33j/index.html';
async function status(p,expected){await p.waitForFunction(x=>document.querySelector('#result')?.textContent.includes('· '+x+' ·'),expected,{timeout:90000});}
async function prepare(p){await ctx.setOffline(false);await p.goto(origin+entry);await status(p,'CACHE-A-PREPARER');await p.locator('#go').click();await status(p,'CONSENTEMENT');await ctx.setOffline(true);await p.reload();await status(p,'CONSENTEMENT')}
async function consent(p,restart=false){
 await p.locator('#idle').check();await p.locator('#newPhone').check();assert.equal(await p.locator('#go').isDisabled(),true);
 await p.locator('#preserved').check();if(restart)await p.locator('#restart').check();await p.locator('#go').click();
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
  return {files,portable,hash};
 },pass);
 await prepare(p);await consent(p);await status(p,'CIBLE-REFUSEE');assert.equal(await p.locator('#filesPanel').isVisible(),false);await close();
 p=await launch('future-phone-fixture');await load(p);
 await prepare(p);await consent(p);await status(p,'CIBLE-REFUSEE');assert.deepEqual(await p.evaluate(()=>indexedDB.databases()),[]);
 await ctx.setOffline(false);await load(p);
 const candidate=await p.evaluate(async({source,pass})=>{
  const r=await api.migration.restoreMigrationCopy(toFiles(source.files),pass,source.portable,{...targetOptions,isolatedCopyConfirmed:true});ck(r.isolatedCopyVerified&&r.liveRestorePerformed===false,'fixture creation');return {id:r.id,rows:r.rows};
 },{source,pass});await close();
 p=await launch('future-phone-fixture');await p.goto(origin+entry);await status(p,'CONSENTEMENT');await ctx.setOffline(true);await p.reload();await status(p,'CONSENTEMENT');
 await consent(p,true);await status(p,'SELECTION');
 const setReceipt=async value=>{await p.locator('#receiptFile').setInputFiles({name:'receipt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});await status(p,'SELECTION')};
 await setReceipt({...source.portable,closingFingerprint:'0'.repeat(64)});
 await p.locator('#files').setInputFiles(source.files.map((x,i)=>({name:'saved-'+i+'.ccav',mimeType:'application/octet-stream',buffer:Buffer.from(x)})).reverse());await status(p,'SELECTION');
 await p.locator('#password').fill(pass);await p.locator('#go').click();await p.waitForFunction(()=>document.querySelector('#info').textContent.includes('Contrôle non abouti'));await status(p,'SELECTION');assert.equal(await p.locator('#password').inputValue(),'');
 await setReceipt(source.portable);await p.locator('#password').fill(pass);await p.locator('#go').click();await status(p,'RELECTURE-OK');assert.match(await p.locator('#review').innerText(),/Redémarrage déclaré, non prouvé/);
 assert.equal(await p.locator('#password').inputValue(),'');
 const r=await p.evaluate(async()=>{
  const root=await navigator.storage.getDirectory(),names=[];const base=await root.getDirectoryHandle('ccai-r33j-encrypted-intake-v1'),parent=await base.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1');for await(const [name] of parent.entries())names.push(name);
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('cyclocoach-r32ac-restore-isolated-v6');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  let ids;try{ids=await new Promise((ok,no)=>{const t=db.transaction('candidates','readonly'),r=t.objectStore('candidates').getAllKeys();t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)})}finally{db.close()}
  return {names,dbs:await indexedDB.databases(),keys:localStorage.length,ids}
 });assert.deepEqual(r.names,[]);assert.deepEqual(r.ids,[candidate.id]);assert.deepEqual(r.dbs,[{name:'cyclocoach-r32ac-restore-isolated-v6',version:1}]);assert.equal(r.keys,0);
 await p.locator('#go').click();await status(p,'CONSENTEMENT');await close();
 p=await launch('original-phone-fixture');await load(p);const unchanged=await p.evaluate(async h=>await captureHash()===h,source.hash);assert.equal(unchanged,true);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R33J-RELINK-UI-OK',sourceUnchanged:unchanged,emptyTargetRefused:true,wrongReceiptRefused:true,ticketNotRequired:true,rows:candidate.rows,onlyExistingCandidate:true,offline:true,encryptedIntakeCleaned:true,externalRequests:outside.length,androidReal:false,activationAuthorized:false}));
}finally{await close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

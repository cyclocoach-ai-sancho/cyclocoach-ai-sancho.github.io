// Synthetic only: independent Chrome contexts, private picker references, no user files.
import {createServer} from 'node:http';import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r31g-')),outside=[],checks=[];let origin,blocked=false,browser,source,target;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=p==='seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic only long password',path=origin+'/origin-backup/banc-r31g/index.html';
const wait=async(p,s)=>{try{await p.getByText('R31G · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000})}catch(e){console.log('unexpected UI',await p.locator('#result').textContent(),await p.locator('#info').textContent());throw e}};
const go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click();
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 source=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});target=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});
 for(const ctx of [source,target])ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const p=await source.newPage();await p.goto(origin+'/seed.html');
 const seed=await p.evaluate(async pass=>{
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides').add({bytes:new Uint8Array(150000).fill(17).buffer,file:new File([new Uint8Array(90000).fill(9)],'fixture.fit')},'fixture');r.result.createObjectStore('settings').add({text:'fiction'},'fixture')};await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});localStorage.setItem('cyclocoach-known-ble-v1','fiction only');
  const v=await import('/origin-backup/snapshot-v3.mjs'),{fingerprint}=await import('/supplement/container.mjs');
  const original=await fingerprint((await v.captureSnapshot({explicit:true,idleConfirmed:true})).blob);const encoded=[];
  for await(const step of v.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536})){const b=new Uint8Array(await step.file.arrayBuffer());let str='';for(let i=0;i<b.length;i+=32768)str+=String.fromCharCode(...b.subarray(i,i+32768));encoded.push(btoa(str))}
  return {encoded,original};
 },pass);
 const files=[];for(const [i,s] of seed.encoded.entries()){const f=resolve(dir,'picker-'+i+'.ccav');await writeFile(f,Buffer.from(s,'base64'));files.push(f)}
 const q=await target.newPage();
 // Every external picker File can be read only once; the initial selection of one file fails.
 await q.addInitScript(()=>{const original=File.prototype.arrayBuffer,seen=new WeakSet();window.__pickerReads=0;window.__pickerFailures=0;let revoked=true;
  File.prototype.arrayBuffer=async function(){if(this.name.startsWith('picker-')){if(seen.has(this))throw new DOMException('Permission lost','NotReadableError');seen.add(this);window.__pickerReads++;if(revoked&&this.name==='picker-1.ccav'){revoked=false;window.__pickerFailures++;throw new DOMException('Permission lost','NotReadableError')}}return original.call(this)};
 });
 await q.goto(path);await wait(q,'CACHE-A-PREPARER');await go(q,'Préparer les ressources hors connexion');await wait(q,'SELECTION');
 const noSource=await q.evaluate(async()=>!(await indexedDB.databases()).some(x=>x.name==='CycloCoach'));assert.equal(noSource,true);
 await target.setOffline(true);blocked=true;
 await q.locator('#files').setInputFiles(files.slice().reverse());
 await q.getByText(new RegExp('^'+(files.length-1)+' fichier\\(s\\) reçu')).waitFor({timeout:60000});await wait(q,'SELECTION');
 assert.match(await q.locator('#info').textContent(),/FICHIER-SELECTION-ILLISIBLE/);checks.push('revoked-picker-reference-reported');
 await q.locator('#files').setInputFiles([files[1],files[0]]);
 await q.getByText(new RegExp('^'+files.length+' fichier\\(s\\) reçu')).waitFor({timeout:60000});await wait(q,'SELECTION');
 assert.match(await q.locator('#info').textContent(),/doublon/);checks.push('retry-and-dedupe');
 const reads=await q.evaluate(()=>({reads:window.__pickerReads,failures:window.__pickerFailures}));assert.equal(reads.reads,files.length+2);assert.equal(reads.failures,1);
 // Remove the original picker files before restoration: only the intake's private copies may be used.
 for(const f of files)await rm(f);checks.push('original-picker-files-unavailable');
 await q.locator('#password').fill(pass);await go(q,'Vérifier et restaurer la copie');await wait(q,'REVIEW');assert.match(await q.locator('#info').textContent(),/PHRASE-OU-CONFIRMATION/);checks.push('consent-required');
 await q.locator('#confirmed').check();await q.locator('#password').fill('incorrect phrase only');await go(q,'Vérifier et restaurer la copie');await wait(q,'REVIEW');assert.match(await q.locator('#info').textContent(),/AUTH/);checks.push('wrong-secret-refused');
 await q.locator('#confirmed').check();await q.locator('#password').fill(pass);await go(q,'Vérifier et restaurer la copie');await wait(q,'RESTAURATION-ISOLEE-OK');assert.match(await q.locator('#info').textContent(),/V3 : 2 enregistrements et 1 base/);assert.equal(await q.locator('#password').inputValue(),'');
 const result=await q.evaluate(async()=>{
  const mod=await import('/origin-backup/selected-restore-v1.mjs'),list=await mod.listAllRecoveryCandidates({explicit:true}),root=await navigator.storage.getDirectory(),intake=await root.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1'),spool=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let ni=0,ns=0;for await(const _ of intake.entries())ni++;for await(const _ of spool.entries())ns++;
  return {verified:list.length===1&&list[0].status==='VERIFIED'&&list[0].storedRows===2,intakeEmpty:ni===0,spoolEmpty:ns===0,noOperationalDB:!(await indexedDB.databases()).some(x=>x.name==='CycloCoach'),offline:!navigator.onLine,reads:window.__pickerReads,mobileWidth:document.documentElement.scrollWidth<=innerWidth};
 });
 assert.ok(result.verified&&result.intakeEmpty&&result.spoolEmpty&&result.noOperationalDB&&result.offline&&result.mobileWidth);assert.equal(result.reads,reads.reads);
 const sourceAfter=await p.evaluate(async()=>{const v=await import('/origin-backup/snapshot-v3.mjs'),{fingerprint}=await import('/supplement/container.mjs');return fingerprint((await v.captureSnapshot({explicit:true,idleConfirmed:true})).blob)});
 assert.equal(sourceAfter,seed.original);assert.deepEqual(outside,[]);checks.push('isolated-restore-offline','no-picker-reread','both-spools-cleaned','source-byte-identical','no-operational-db','no-external-network','mobile-width');
 console.log(JSON.stringify({schema:'R31G-picker-synthetic-v1',checks,...result,androidValidated:false,liveRestorePerformed:false,activationAuthorized:false}));
}finally{await target?.close();await source?.close();await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

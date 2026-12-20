// Real UI on synthetic data, offline in a private desktop Chromium profile.
import {createServer} from 'node:http';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r29y-')),outside=[],checks=[];let origin,blocked=false,browser,context;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=p==='seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic only long password',path=origin+'/origin-backup/banc-r29y/index.html';
const wait=async(p,s)=>{try{await p.getByText('R29Y · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000});console.log('fixture: '+s)}catch(e){console.log('fixture: unexpected UI state',await p.locator('#result').textContent(),await p.locator('#info').textContent());throw e}},go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click();
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});context=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',acceptDownloads:true});
 context.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const p=await context.newPage();await p.goto(origin+'/seed.html');
 // More than one default-sized volume, without a real FIT or route.
 await p.evaluate(async()=>{const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides').add({bytes:new Uint8Array(9*1024*1024).fill(17).buffer},'fixture');r.result.createObjectStore('settings').add({text:'fiction'},'fixture')};await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});localStorage.setItem('cyclocoach-known-ble-v1','fiction only')});
 await p.goto(path);await wait(p,'CACHE-A-PREPARER');await go(p,'Préparer les ressources hors connexion');await wait(p,'CACHE-OK');checks.push('cache-prepared');
 blocked=true;await context.setOffline(true);await p.reload();await wait(p,'CACHE-OK');checks.push('offline-reload');
 assert.equal(await p.locator('#stop').isDisabled(),true);assert.equal(await p.locator('#go').isEnabled(),true);
 await go(p,'Continuer');await wait(p,'EXPORT-PRET');await p.locator('#idleConfirmed').check();
 await p.locator('#password').fill(pass);await p.locator('#confirm').fill('mismatched phrase only');await go(p,'Créer le premier volume');
 await p.getByText(/Saisie ou confirmation non valide/).waitFor();assert.equal(await p.locator('#password').inputValue(),'');assert.equal(await p.locator('#confirm').inputValue(),'');checks.push('mismatch-cleared');
 await p.locator('#password').fill(pass);await p.locator('#confirm').fill(pass);await go(p,'Créer le premier volume');await wait(p,'VOLUME-PRET');assert.equal(await p.locator('#password').inputValue(),'');assert.equal(await p.locator('#confirm').inputValue(),'');checks.push('secret-fields-cleared');
 // No early success, actual downloads with arbitrary names.
 const files=[];
 for(let i=0;i<3;i++){const dl=p.waitForEvent('download');await go(p,i===2?'Télécharger la clôture':'Télécharger ce volume');const target=resolve(dir,['second.txt','alpha.ccav','closing.bin'][i]);await (await dl).saveAs(target);files.push(target);await wait(p,i===2?'CLOTURE-DEMANDEE':'VOLUME-DEMANDE');assert.match(await p.locator('#info').textContent(),/incomplet|pas encore vérifiée/);if(i!==2){await go(p,'Préparer le volume suivant');await wait(p,i===1?'CLOTURE-PRETE':'VOLUME-PRET')}}
 checks.push('three-real-downloads-no-premature-proof');
 await go(p,'Vérifier les fichiers téléchargés');await wait(p,'VERIFICATION-PRETE');
 await p.locator('#files').setInputFiles(files.slice(0,2));await p.locator('#password').fill(pass);await go(p,'Vérifier la sauvegarde');await wait(p,'VERIFICATION-REVIEW');assert.equal(await p.locator('#password').inputValue(),'');checks.push('missing-closing-refused');
 await p.locator('#files').setInputFiles(files.slice().reverse());await p.locator('#password').fill('incorrect phrase only');await go(p,'Réessayer la vérification');await wait(p,'VERIFICATION-REVIEW');assert.match(await p.locator('#info').textContent(),/AUTH/);assert.equal(await p.locator('#password').inputValue(),'');checks.push('wrong-secret-refused');
 await p.locator('#password').fill(pass);await go(p,'Réessayer la vérification');await wait(p,'JEU-EXACT-VERIFIE');assert.match(await p.locator('#info').textContent(),/correspond exactement/);checks.push('corrected-exact-verified');
 await go(p,'Revenir au menu');await wait(p,'CACHE-OK');await p.reload();await wait(p,'CACHE-OK');await p.locator('#mode').selectOption('verify');await go(p,'Continuer');await wait(p,'VERIFICATION-PRETE');await p.locator('#files').setInputFiles(files.slice().reverse());await p.locator('#password').fill(pass);await go(p,'Vérifier la sauvegarde');await wait(p,'JEU-VALIDE');assert.match(await p.locator('#info').textContent(),/identité avec le dernier export non établie/);checks.push('independent-check-after-reload');
 await go(p,'Revenir au menu');await p.locator('#mode').selectOption('export');await go(p,'Continuer');await wait(p,'EXPORT-PRET');await p.locator('#idleConfirmed').check();await p.locator('#password').fill(pass);await p.locator('#confirm').fill(pass);await go(p,'Créer le premier volume');await wait(p,'VOLUME-PRET');await go(p,'Interrompre');await wait(p,'REVIEW');assert.equal(await p.locator('#stop').isDisabled(),true);checks.push('interrupted-export-no-closure');
 assert.ok(await p.evaluate(async()=>{const names=await indexedDB.databases(),root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let n=0;for await(const _ of dir.entries())n++;return names.length===1&&names[0].name==='CycloCoach'&&localStorage.getItem('cyclocoach-known-ble-v1')==='fiction only'&&n===0&&!navigator.onLine&&!!navigator.serviceWorker.controller&&document.documentElement.scrollWidth<=innerWidth}));checks.push('no-candidate-or-secret-storage','mobile-width','no-temporary-residue');
 // Evict only the worker's cached static copy (not the active worker); the proof
 // should fail and the explicit online repair should rebuild this bank's cache.
 await p.evaluate(async()=>{const name=(await caches.keys()).find(x=>x.startsWith('cyclocoach-origin-r29y-v1-'));const c=await caches.open(name);if(!await c.delete(new URL('./sw.mjs',location.href)))throw Error('cache fixture');});
 blocked=false;await context.setOffline(false);await p.reload();await wait(p,'CACHE-REVIEW');await go(p,'Préparer les ressources hors connexion');await wait(p,'CACHE-OK');checks.push('explicit-cache-repair');
 // R30F: an interrupted restoration must not be re-exported as a new backup.
 // Install an artificial marker only in this isolated synthetic profile.
 blocked=true;await context.setOffline(true);
 await p.evaluate(async()=>{
  const r=indexedDB.open('cyclocoach-origin-recovery-journal-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('state').add({schema:'CCAI-origin-recovery-startup-v1',format:'CCAI-origin-snapshot-v3',id:crypto.randomUUID(),snapshotDigest:'a'.repeat(64),databases:1,rows:2,localKeys:1,state:'BUILDING',verified:false,admitted:false},'current');
  await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});
 });
 await p.locator('#mode').selectOption('export');await go(p,'Continuer');await wait(p,'REVIEW');assert.match(await p.locator('#info').textContent(),/Restauration à contrôler/);assert.equal(await p.locator('#secret').isVisible(),false);checks.push('recovery-blocks-export-before-secret');
 // Reading separately selected existing encrypted files remains safe and available.
 await p.locator('#mode').selectOption('verify');await go(p,'Continuer');await wait(p,'VERIFICATION-PRETE');await p.locator('#files').setInputFiles(files);await p.locator('#password').fill(pass);await go(p,'Vérifier la sauvegarde');await wait(p,'JEU-VALIDE');checks.push('recovery-preserves-existing-file-verification');
 await go(p,'Revenir au menu');await p.evaluate(async()=>{
  const r=indexedDB.open('cyclocoach-origin-recovery-journal-v1');const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  try{await new Promise((ok,no)=>{const t=db.transaction('state','readwrite'),s=t.objectStore('state'),get=s.get('current');get.onsuccess=()=>s.put({...get.result,state:'ADMITTED',verified:true,admitted:true},'current');t.oncomplete=ok;t.onabort=()=>no(t.error)})}finally{db.close()}
 });
 await p.locator('#mode').selectOption('export');await go(p,'Continuer');await wait(p,'EXPORT-PRET');
 // Revoke between the preflight and the confirmed start.
 await p.evaluate(async()=>{const r=indexedDB.open('cyclocoach-origin-recovery-journal-v1');const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});try{await new Promise((ok,no)=>{const t=db.transaction('state','readwrite'),s=t.objectStore('state'),g=s.get('current');g.onsuccess=()=>s.put({...g.result,state:'ROLLBACK',verified:false,admitted:false},'current');t.oncomplete=ok;t.onabort=()=>no(t.error)})}finally{db.close()}});
 await p.locator('#idleConfirmed').check();await p.locator('#password').fill(pass);await p.locator('#confirm').fill(pass);await go(p,'Créer le premier volume');await wait(p,'REVIEW');assert.match(await p.locator('#info').textContent(),/Restauration à contrôler/);assert.equal(await p.locator('#password').inputValue(),'');assert.equal(await p.locator('#confirm').inputValue(),'');checks.push('recovery-rechecked-at-export-start');
 await p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('cyclocoach-origin-recovery-journal-v1');r.onsuccess=ok;r.onerror=r.onblocked=no}));
 assert.equal(outside.length,0);checks.push('no-external-traffic');
 console.log(JSON.stringify({schema:'R29Y-synthetic-offline-ui-v1',checks,downloads:files.length,offline:true,viewportWidth:360,androidValidated:false,liveRestorePerformed:false,activationAuthorized:false}));
}finally{await context?.close();await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

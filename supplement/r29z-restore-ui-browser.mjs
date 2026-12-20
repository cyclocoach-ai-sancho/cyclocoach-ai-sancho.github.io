// Synthetic private desktop Chromium, no actual user sources and no live restore.
import {createServer} from 'node:http';import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r29z-')),outside=[],checks=[];let origin,blocked=false,browser,context;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=p==='seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic only long password',path=origin+'/origin-backup/banc-r29z/index.html';
const wait=async(p,s)=>{try{await p.getByText('R29Z · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000});console.log('fixture: '+s)}catch(e){console.log('unexpected UI',await p.locator('#result').textContent(),await p.locator('#info').textContent());throw e}},go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click();
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});context=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',acceptDownloads:true});
 context.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const p=await context.newPage();await p.goto(origin+'/seed.html');
 const seed=await p.evaluate(async pass=>{
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides').add({bytes:new Uint8Array(90000).fill(17).buffer},'fixture');r.result.createObjectStore('settings').add({text:'fiction'},'fixture')};await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});localStorage.setItem('cyclocoach-known-ble-v1','fiction only');
  const versions=[await import('/origin-backup/snapshot-v1.mjs'),await import('/origin-backup/snapshot-v2.mjs'),await import('/origin-backup/snapshot-v3.mjs')],api=await import('/origin-backup/selected-restore-v1.mjs'),{fingerprint}=await import('/supplement/container.mjs');
  const original=await fingerprint((await versions[2].captureSnapshot({explicit:true,idleConfirmed:true})).blob),sets=[];
  for(const v of versions){const files=[];for await(const step of v.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536}))files.push(step.file);sets.push(files)}
  let interrupted=false;const ctl=new AbortController();try{await api.restoreSelectedOriginVolumes(sets[2],pass,{explicit:true,isolatedConfirmed:true,signal:ctl.signal,progress:(n,t,k)=>{if(k==='restauration'&&n===1)ctl.abort()}})}catch(e){interrupted=ctl.signal.aborted}
  const list=await api.listAllRecoveryCandidates({explicit:true});if(!interrupted||list.length!==1||list[0].status!=='INCOMPLETE')throw Error('interruption not retained');
  const encoded=[];for(const files of sets){const out=[];for(const f of files){const b=new Uint8Array(await f.arrayBuffer());let str='';for(let i=0;i<b.length;i+=32768)str+=String.fromCharCode(...b.subarray(i,i+32768));out.push(btoa(str))}encoded.push(out)}
  return {encoded,original,incompleteId:list[0].id};
 },pass);
 const files=[];for(const [v,encoded] of seed.encoded.entries()){const set=[];for(const [i,s] of encoded.entries()){const f=resolve(dir,'random-'+v+'-'+i+'.bin');await writeFile(f,Buffer.from(s,'base64'));set.push(f)}files.push(set)}
 checks.push('interrupted-candidate-retained');
 await p.goto(path);await wait(p,'CACHE-A-PREPARER');await go(p,'Préparer les ressources hors connexion');await wait(p,'CACHE-OK');blocked=true;await context.setOffline(true);await p.reload();await wait(p,'CACHE-OK');checks.push('cache-offline');
 await p.locator('#mode').selectOption('candidates');await go(p,'Continuer');await wait(p,'CANDIDATS-OK');assert.match(await p.locator('#candidateList').textContent(),/Incomplète/);assert.match(await p.locator('#candidateList').textContent(),new RegExp(seed.incompleteId));await go(p,'Continuer');await wait(p,'CACHE-OK');
 for(let v=0;v<3;v++){
  await p.locator('#mode').selectOption('restore');await go(p,'Continuer');await wait(p,'RESTAURATION-PRETE');await p.locator('#files').setInputFiles(files[v].slice().reverse());await p.locator('#password').fill(pass);
  if(v===0){await go(p,'Vérifier et restaurer la copie');await wait(p,'RESTAURATION-REVIEW');assert.match(await p.locator('#info').textContent(),/NON-CONFIRMEE/);checks.push('separate-consent-required');await p.locator('#isolatedConfirmed').check();await p.locator('#password').fill('incorrect phrase only');await go(p,'Réessayer la restauration');await wait(p,'RESTAURATION-REVIEW');assert.match(await p.locator('#info').textContent(),/AUTH/);checks.push('wrong-secret-refused');await p.locator('#password').fill(pass);await go(p,'Réessayer la restauration')}
  else{await p.locator('#isolatedConfirmed').check();await go(p,'Vérifier et restaurer la copie')}
  await wait(p,'RESTAURATION-ISOLEE-OK');assert.match(await p.locator('#info').textContent(),new RegExp('V'+(v+1)+' : 2 enregistrements'));assert.equal(await p.locator('#password').inputValue(),'');checks.push('v'+(v+1)+'-isolated-restored');
  await go(p,'Consulter les copies isolées');await wait(p,'CANDIDATS-OK');assert.equal(await p.locator('#candidateChoice option').count(),2);await go(p,'Continuer');await wait(p,'CACHE-OK')
 }
 // Only incomplete candidate offered; deletion without separate confirmation refused.
 await p.locator('#mode').selectOption('candidates');await go(p,'Continuer');await wait(p,'CANDIDATS-OK');await p.locator('#candidateChoice').selectOption({index:1});await go(p,'Continuer');await wait(p,'CANDIDATS-SUPPRESSION');await go(p,'Supprimer cette copie incomplète');await wait(p,'CANDIDATS-REVIEW');checks.push('deletion-without-confirmation-refused');
 await go(p,'Reconsulter les copies');await wait(p,'CANDIDATS-OK');await p.locator('#candidateChoice').selectOption({index:1});await go(p,'Continuer');await wait(p,'CANDIDATS-SUPPRESSION');await p.locator('#deleteConfirmed').check();await go(p,'Supprimer cette copie incomplète');await wait(p,'CANDIDATS-SUPPRESSION-OK');await go(p,'Actualiser les copies isolées');await wait(p,'CANDIDATS-OK');assert.equal(await p.locator('#candidateChoice option').count(),1);checks.push('exact-target-deleted');
 const proof=await p.evaluate(async original=>{
  const api=await import('/origin-backup/selected-restore-v1.mjs'),{captureSnapshot}=await import('/origin-backup/snapshot-v3.mjs'),{fingerprint}=await import('/supplement/container.mjs'),list=await api.listAllRecoveryCandidates({explicit:true});
  if(list.length!==3||!list.every(r=>r.status==='VERIFIED'&&r.storedRows===2&&r.expectedRows===2))throw Error('verified copies not preserved');
  let refused=false;try{await api.discardSelectedIncompleteCandidate(list[0].format,list[0].id,{explicit:true,confirmation:list[0].id})}catch(e){refused=e.message==='CANDIDAT-INCOMPLET-REQUIS'}
  if(!refused)throw Error('verified deletion not refused');
  const current=await fingerprint((await captureSnapshot({explicit:true,idleConfirmed:true})).blob),root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let n=0;for await(const _ of dir.entries())n++;
  return {verified:list.length,sourceExact:current===original,verifiedDeletionRefused:refused,noSpool:n===0,mobileWidth:document.documentElement.scrollWidth<=innerWidth,offline:!navigator.onLine};
 },seed.original);
 assert.ok(proof.sourceExact&&proof.verifiedDeletionRefused&&proof.noSpool&&proof.mobileWidth&&proof.offline);checks.push('source-byte-identical','verified-copies-protected','spool-empty','mobile-width');
 await go(p,'Continuer');await wait(p,'CACHE-OK');await p.locator('#mode').selectOption('verify');await go(p,'Continuer');await wait(p,'VERIFICATION-PRETE');await p.locator('#files').setInputFiles(files[2]);await p.locator('#password').fill(pass);await go(p,'Vérifier la sauvegarde');await wait(p,'JEU-VALIDE');checks.push('verification-preserved');
 await go(p,'Revenir au menu');await p.locator('#mode').selectOption('export');await go(p,'Continuer');await wait(p,'EXPORT-PRET');await p.locator('#idleConfirmed').check();await p.locator('#password').fill(pass);await p.locator('#confirm').fill(pass);await go(p,'Créer le premier volume');await wait(p,'VOLUME-PRET');await go(p,'Interrompre');await wait(p,'REVIEW');checks.push('export-preserved');
 assert.equal(outside.length,0);checks.push('no-external-traffic');console.log(JSON.stringify({schema:'R29Z-synthetic-isolated-ui-v1',checks,...proof,androidValidated:false,liveRestorePerformed:false,activationAuthorized:false}));
}finally{await context?.close();await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

// Linux CI only. Each real SIGKILL targets a private Chromium process group created here.
// No user profile, real FIT, account or browser is ever accessed.
import http from 'node:http';
import {readFile,mkdtemp,rm,stat} from 'node:fs/promises';
import {resolve,dirname,sep,join} from 'node:path';import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),require=createRequire((process.env.CYCLOCOACH_PLAYWRIGHT??process.cwd())+'/package.json'),{chromium}=require('playwright');
const work=await mkdtemp(join(tmpdir(),'ccai-r29c2-')),profile=join(work,'profile');
const server=http.createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;if(path==='/fixture'){res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8"><title>R29C2 synthetic process kill</title><input type="file" id="files" multiple>');return}
 const p=resolve(root,'.'+path);if(!p.startsWith(root+sep)||!p.endsWith('.mjs'))throw Error();res.setHeader('content-type','text/javascript');res.end(await readFile(p));
}catch{res.statusCode=404;res.end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port,wait=ms=>new Promise(ok=>setTimeout(ok,ms));
let current=null;const kills=[],checks=[],pass='fictional R29C2 fixture secret';
async function start(){
 // Remove only the stale debugging endpoint in our own dedicated temporary profile.
 await rm(join(profile,'DevToolsActivePort'),{force:true});
 const child=spawn(process.env.CYCLOCOACH_CHROMIUM??chromium.executablePath(),['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{detached:true,stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',x=>{stderr=(stderr+x.toString()).slice(-2500)});
 const died=new Promise((ok,no)=>{child.once('exit',(code,signal)=>ok({code,signal}));child.once('error',no)});
 current={child,died};let endpoint=null;
 for(let i=0;i<200;i++){
  if(child.exitCode!==null||child.signalCode!==null)throw Error('Chromium startup: '+stderr);
  try{const [port,path]=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).trim().split('\n');if(/^\d+$/.test(port)&&path?.startsWith('/devtools/browser/')){endpoint='ws://127.0.0.1:'+port+path;break}}catch{}
  await wait(50);
 }
 assert.ok(endpoint,'CDP endpoint');
 const browser=await chromium.connectOverCDP(endpoint),context=browser.contexts()[0];assert.ok(context);current.browser=browser;current.context=context;
 const page=await context.newPage();current.page=page;await page.goto(origin+'/fixture');
 await page.evaluate(async()=>{window.api={...await import('/origin-backup/snapshot-v1.mjs'),...await import('/origin-backup/staging-v1.mjs'),...await import('/origin-backup/recovery-v1.mjs'),...await import('/origin-backup/recovery-lock-v1.mjs')};window.req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>no(Error('IDB'))})});
 await context.setOffline(true);assert.equal(await page.evaluate(()=>navigator.onLine),false);return page;
}
async function cleanStop(){
 const c=current,cdp=await c.browser.newBrowserCDPSession();await cdp.send('Browser.close').catch(()=>{});const ended=await Promise.race([c.died, new Promise(ok=>{const t=setTimeout(()=>ok(null),10000);t.unref()})]);assert.ok(ended,'clean browser exit');assert.equal(ended.signal,null);assert.equal(ended.code,0);current=null;
}
async function kill(label){
 const c=current;assert.ok(c?.child.pid>1&&c.child.exitCode===null&&c.child.signalCode===null);
 process.kill(-c.child.pid,'SIGKILL');const ended=await c.died;assert.equal(ended.signal,'SIGKILL');kills.push(label);current=null;
}
async function pauseAndKill(label,operation){
 const {context,page}=current,cdp=await context.newCDPSession(page);await cdp.send('Debugger.enable');
 let paused;const event=new Promise(ok=>cdp.once('Debugger.paused',ok));
 const pending=operation(page).then(()=>({finished:true}),e=>({finished:false,reason:String(e.message)}));
 const outcome=await Promise.race([event.then(e=>({paused:e})),pending.then(x=>({ended:x})),new Promise(ok=>{const t=setTimeout(()=>ok({timeout:true}),20000);t.unref()})]);
 assert.ok(outcome.paused,label+' before debugger pause: '+JSON.stringify(outcome.ended??outcome));
 paused=outcome.paused;assert.ok(paused.callFrames.length>0);
 await kill(label);const result=await pending;assert.equal(result.finished,false,'killed evaluation must not finish');await wait(300);
}
async function seed(page){
 await page.evaluate(async()=>{
  const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{
   const db=r.result,rides=db.createObjectStore('rides',{keyPath:'id'}),settings=db.createObjectStore('settings',{keyPath:'id'});rides.createIndex('byName','name');
   for(let i=0;i<3;i++){const bytes=new Uint8Array(90000);for(let n=0;n<bytes.length;n++)bytes[n]=(n+i*53)%256;rides.add({id:'ride-'+i,name:'Synthetic ride '+i,buffer:bytes.buffer,original:new File(['<gpx/>'],'fixture.gpx',{lastModified:i,type:'application/gpx+xml'})})}
   settings.add({id:'profile',mass:76.6,units:'km'});
  };const db=await window.req(r);db.close();localStorage.setItem('cyclocoach-known-ble-v1','{"heart":null,"cadence":null}');
 });
}
async function sourceProof(page){
 return page.evaluate(async()=>{
  const s=await api.captureSnapshot({explicit:true,idleConfirmed:true});const hash=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const records=[];await api.parseSnapshot(s.blob,{onRecord:async(r,raw)=>records.push({database:r.database,store:r.store,ordinal:r.ordinal,hash:await hash(raw)})});
  return {hash:await hash(s.blob),rows:s.manifest.rowCount,local:s.manifest.local.map(x=>({key:x.key,present:x.present,value:x.value})),records};
 });
}
async function saveVolume(page,name){
 const path=join(work,name),waiting=page.waitForEvent('download');
 await page.evaluate(n=>{const url=URL.createObjectURL(window.volume.file);const a=document.createElement('a');a.href=url;a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)},name);
 const download=await waiting;await download.saveAs(path);assert.ok((await stat(path)).size>0);return path;
}
async function beginExport(page){
 await page.evaluate(password=>{window.arm=false;window.generator=api.exportOriginSnapshot(password,password,{explicit:true,idleConfirmed:true,volumeBytes:65536,progress:(n,t,phase)=>{if(window.arm&&phase==='chiffrement'){debugger;}}})},pass)
}
async function stepExport(page){return page.evaluate(async()=>{const n=await window.generator.next();if(n.done)return null;window.volume=n.value;return {name:n.value.name,final:n.value.final,proof:n.value.proof.localReadbackVerified}})}
async function select(page,paths){await page.locator('#files').setInputFiles(paths)}
async function restore(page){return page.evaluate(password=>api.restoreOriginVolumes([...document.getElementById('files').files],password,{explicit:true}),pass)}
async function list(page){return page.evaluate(()=>api.listRecoveryCandidates({explicit:true}))}
async function spoolFiles(page){return page.evaluate(async()=>{try{const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');const a=[];for await(const [n,h] of dir.entries())if(h.kind==='file')a.push(n);return a}catch(e){if(e.name==='NotFoundError')return [];throw e}})}
async function rejected(work,pattern){await assert.rejects(work,pattern)}
try{
 let p=await start();await seed(p);const initial=await sourceProof(p);assert.equal(initial.rows,4);
 // A clean shutdown/reopen establishes that the fictional source already resides on disk,
 // not just in Chromium's pending localStorage cache. Do not mix fixture initialization with export-loss testing.
 await cleanStop();p=await start();const baseline=await sourceProof(p);assert.deepEqual(baseline,initial);checks.push('seed-durable-before-test');
 await beginExport(p);const first=await stepExport(p);assert.ok(first.proof&&!first.final);
 const incompleteFile=await saveVolume(p,first.name);
 await p.evaluate(()=>{window.arm=true});
 await pauseAndKill('export-second-volume-encryption',page=>stepExport(page));
 p=await start();assert.deepEqual(await sourceProof(p),baseline);checks.push('source-intact-after-export-kill');
 await select(p,[incompleteFile]);await rejected(()=>restore(p),/INCOMPLET/);assert.deepEqual(await list(p),[]);assert.deepEqual(await spoolFiles(p),[]);checks.push('incomplete-export-rejected');
 await beginExport(p);const full=[];
 while(true){const v=await stepExport(p);if(!v)break;assert.equal(v.proof,true);full.push(await saveVolume(p,v.name));if(v.final)break}
 assert.ok(full.length>=3&&!full.includes(incompleteFile));checks.push('new-export-closed-and-saved');
 // Mixing a first volume from the abandoned set with the new set must be refused.
 await select(p,[incompleteFile,...full.slice(1)]);await rejected(()=>restore(p),/CHAINE|ORDRE/);assert.deepEqual(await list(p),[]);checks.push('abandoned-and-new-volumes-never-mixed');
 // Actual process loss after a committed candidate row, with the authenticated spool still present.
 await select(p,full);
 await pauseAndKill('restore-after-first-committed-row',page=>page.evaluate(password=>api.restoreOriginVolumes([...document.getElementById('files').files],password,{explicit:true,progress:(n,t,phase)=>{if(phase==='restauration'&&n===1){debugger;}}}),pass));
 p=await start();assert.deepEqual(await sourceProof(p),baseline);const early=await list(p);assert.equal(early.length,1);assert.equal(early[0].status,'INCOMPLETE');assert.equal(early[0].storedRows,1);assert.equal(early[0].expectedRows,4);
 const abandoned=await spoolFiles(p);assert.ok(abandoned.length>=1);checks.push('interrupted-row-remains-non-active');
 // The next restart is also killed after reading the permanent copy, before verified status.
 await select(p,full);
 await pauseAndKill('restore-during-post-cleanup-readback',page=>page.evaluate(password=>api.restoreOriginVolumes([...document.getElementById('files').files],password,{explicit:true,progress:(n,t,phase)=>{if(phase==='relecture-persistante'&&n===1){debugger;}}}),pass));
 p=await start();assert.deepEqual(await sourceProof(p),baseline);const late=await list(p);assert.equal(late.length,2);assert.ok(late.every(x=>x.status==='INCOMPLETE'));assert.ok(late.some(x=>x.storedRows===4&&x.expectedRows===4));assert.deepEqual(await spoolFiles(p),[]);checks.push('complete-row-count-alone-does-not-promote');
 // New full attempt, not a continuation of an unauthenticated partial candidate.
 await select(p,full);const proof=await restore(p);
 assert.equal(proof.status,'VERIFIED');assert.equal(proof.rows,4);assert.equal(proof.verifiedAfterTemporaryRemoval,true);assert.equal(proof.liveRestorePerformed,false);assert.equal(proof.activationAuthorized,false);assert.deepEqual(await sourceProof(p),baseline);
 assert.deepEqual(await spoolFiles(p),[]);checks.push('restart-full-restore-exact');
 const inventory=await list(p);assert.equal(inventory.length,3);assert.equal(inventory.filter(x=>x.status==='VERIFIED').length,1);checks.push('abandoned-candidates-distinguished');
 await rejected(()=>p.evaluate(id=>api.discardIncompleteCandidate(id,{explicit:true,confirmation:id}),proof.id),/VERIFIE-PROTEGE/);checks.push('verified-candidate-protected');
 const blocked=await p.evaluate(async id=>navigator.locks.request(api.RESTORE_LOCK,async()=>{try{await api.discardIncompleteCandidate(id,{explicit:true,confirmation:id});return 'UNEXPECTED'}catch(e){return e.message}}),early[0].id);assert.equal(blocked,'RESTAURATION-OCCUPEE');checks.push('cleanup-refused-during-active-lease');
 for(const c of inventory.filter(x=>x.status==='INCOMPLETE')){const r=await p.evaluate(id=>api.discardIncompleteCandidate(id,{explicit:true,confirmation:id}),c.id);assert.equal(r.removedRows,c.storedRows)}
 const final=await list(p);assert.equal(final.length,1);assert.equal(final[0].id,proof.id);assert.equal(final[0].storedRows,4);assert.deepEqual(await sourceProof(p),baseline);checks.push('targeted-cleanup-without-source-loss');
 // Independently verify bytes in persisted candidate after all restarts and cleanup.
 const exact=await p.evaluate(async id=>{const db=await req(indexedDB.open('cyclocoach-r29c-restore-isolated-v1'));try{const r=await req(db.transaction('rows').objectStore('rows').get([id,0]));const v=r.value,b=new Uint8Array(v.buffer);return b.length===90000&&b.every((x,n)=>x===n%256)&&await v.original.text()==='<gpx/>'}finally{db.close()}},proof.id);assert.equal(exact,true);checks.push('original-bytes-after-three-real-kills');
 console.log(JSON.stringify({schema:'R29C2-kill-report-v1',synthetic:true,offline:true,killSignal:'SIGKILL',kills,checks,files:full.length,originalRows:4,abandonedSpoolAfterEarlyKill:abandoned.length,liveRestorePerformed:false,activationAuthorized:false}));
}finally{
 if(current){try{await current.browser?.close()}catch{};if(current.child.exitCode===null&&current.child.signalCode===null)try{process.kill(-current.child.pid,'SIGKILL')}catch{};await current.died.catch(()=>{})}
 await new Promise(ok=>server.close(ok));await rm(work,{recursive:true,force:true});
}

// Linux CI only. Each real SIGKILL targets a private Chromium process group created here.
// No user profile, real FIT, account or browser is ever accessed.
import http from 'node:http';
import {readFile,mkdtemp,rm,stat} from 'node:fs/promises';
import {resolve,dirname,sep,join} from 'node:path';import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),require=createRequire((process.env.CYCLOCOACH_PLAYWRIGHT??process.cwd())+'/package.json'),{chromium}=require('playwright');
const work=await mkdtemp(join(tmpdir(),'ccai-r29c3-')),profile=join(work,'profile');
const server=http.createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;if(path==='/fixture'){res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8"><title>R29C3 synthetic journey process kill</title><input type="file" id="files" multiple>');return}
 const p=resolve(root,'.'+path);if(!p.startsWith(root+sep)||!p.endsWith('.mjs'))throw Error();res.setHeader('content-type','text/javascript');res.end(await readFile(p));
}catch{res.statusCode=404;res.end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port,wait=ms=>new Promise(ok=>setTimeout(ok,ms));
let current=null;const kills=[],checks=[],pass='fictional R29C3 fixture secret';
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
 await page.evaluate(async()=>{const path='/coach-route-forecast/long-distance/';window.api={...await import(path+'storage-resume-v1.mjs'),...await import(path+'import-v1.mjs'),...await import(path+'journey-backup-verified-v1.mjs'),...await import(path+'journey-backup-volumes-v1.mjs'),...await import(path+'journey-recovery-v1.mjs'),...await import(path+'journey-list-v1.mjs'),...await import(path+'volume-spool-v1.mjs')};window.req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>no(Error('IDB '+r.error?.message))});window.store=suffix=>api.resumableJourneyStore({dbName:'cyclocoach-long-journeys-v1-fixture-r29c3-'+suffix})});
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
 return page.evaluate(async()=>{
  let xml='<?xml version="1.0"?><gpx version="1.1"><trk><trkseg>';
  for(let i=0;i<=60000;i++){const lat=47+i*(150000/6371000*180/Math.PI/60000);xml+='<trkpt lat="'+lat.toFixed(7)+'" lon="-0.5"><ele>100</ele></trkpt>'}
  xml+='</trkseg></trk></gpx>';const src=store('src'),{meta}=await api.importJourney(src,new Blob([xml]),{selection:'track-0',explicit:true});
  const stage=await src.readStage(meta.id,2);await src.saveProgress(meta.id,2,stage.body.firstOrdinal+5,{explicit:true,expectedRevision:0});return meta.id;
 });
}
async function sourceProof(page,id,suffix='src'){
 return page.evaluate(async({id,suffix})=>{
  const s=store(suffix),m=await s.meta(id),proof=await api.verifySource(s,id),progress=await s.readProgress(id),original=await s.original(id);
  const bytes=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await original.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
  return {id,bytes,originalBytes:original.size,stageCount:m.stageCount,tailDigest:m.tailDigest,distanceM:m.distanceM,pointCount:proof.pointCount,progress:{ordinal:progress.token.ordinal,stage:progress.token.stageIndex,revision:progress.revision}};
 },{id,suffix});
}
async function saveVolume(page,name){
 const path=join(work,name),waiting=page.waitForEvent('download');
 await page.evaluate(n=>{const url=URL.createObjectURL(window.volume.file),a=document.createElement('a');a.href=url;a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)},name);
 const download=await waiting;await download.saveAs(path);assert.ok((await stat(path)).size>0);return path;
}
async function beginExport(page,id){
 await page.evaluate(({id,password})=>{window.arm=false;window.generator=api.exportVerifiedJourneyVolumes(store('src'),id,password,password,{explicit:true,volumeBytes:524288,progress:(n,t,phase)=>{if(window.arm&&phase==='chiffrement'){debugger;}}})},{id,password:pass});
}
async function stepExport(page){return page.evaluate(async()=>{const n=await window.generator.next();if(n.done)return null;window.volume=n.value;return {name:n.value.name,final:n.value.final,proof:n.value.proof.localReadbackVerified}})}
async function select(page,paths){await page.locator('#files').setInputFiles(paths)}
async function restore(page,suffix,{resume=false,hook=null}={}){
 return page.evaluate(({suffix,password,resume,hook})=>{
  const real=store(suffix);
  // Instrument only the stream boundary of the actual adapter, without changing its storage.
  // The consumer asks for its next record only after append() has committed and reread the stage.
  const target=hook?{...real,restoreSnapshot:async(stream,options)=>{
   async function* instrument(){for await(const r of stream){yield r;if(hook==='prefix'&&r.kind==='stage'&&r.stage.body.index===0){debugger;}}}
   const result=await real.restoreSnapshot(instrument(),options);if(hook==='commit'){debugger;}return result;
  }}:real;
  return api.restoreJourneyVolumesDisk(target,[...document.getElementById('files').files],password,{explicit:true,resumeIncomplete:resume});
 },{suffix,password:pass,resume,hook});
}
async function inspect(page,id,suffix){
 return page.evaluate(({id,suffix})=>api.inspectJourneyRecovery(store(suffix),id,{explicit:true}),{id,suffix});
}
async function catalogue(page,suffix){
 return page.evaluate(suffix=>api.listJourneyPage({dbName:'cyclocoach-long-journeys-v1-fixture-r29c3-'+suffix}),suffix);
}
async function spoolFiles(page){return page.evaluate(async()=>{try{const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');const a=[];for await(const [n,h] of dir.entries())if(h.kind==='file')a.push(n);return a}catch(e){if(e.name==='NotFoundError')return [];throw e}})}
async function stageCount(page,id,suffix){
 return page.evaluate(async({id,suffix})=>{const db=await req(indexedDB.open('cyclocoach-long-journeys-v1-fixture-r29c3-'+suffix));try{return await new Promise((ok,no)=>{const tx=db.transaction('stages','readonly'),r=tx.objectStore('stages').count(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));tx.oncomplete=()=>ok(r.result);tx.onabort=no})}finally{db.close()}},{id,suffix});
}
try{
 let p=await start();const id=await seed(p),initial=await sourceProof(p,id);assert.equal(initial.pointCount,60001);assert.equal(initial.stageCount,4);assert.ok(Math.abs(initial.distanceM-150000)<500);
 await cleanStop();p=await start();const baseline=await sourceProof(p,id);assert.deepEqual(baseline,initial);checks.push('150km-dense-source-and-checkpoint-durable');
 await beginExport(p,id);const first=await stepExport(p);assert.ok(first.proof&&!first.final);
 const incompleteFile=await saveVolume(p,first.name);await p.evaluate(()=>{window.arm=true});
 await pauseAndKill('journey-export-next-volume-encryption',page=>stepExport(page));
 p=await start();assert.deepEqual(await sourceProof(p,id),baseline);checks.push('source-and-checkpoint-unchanged-after-export-crash');
 await select(p,[incompleteFile]);await assert.rejects(restore(p,'dst'),/INCOMPLET/);assert.equal((await inspect(p,id,'dst')).status,'ABSENT');assert.deepEqual(await spoolFiles(p),[]);checks.push('incomplete-set-does-not-create-journey');
 await beginExport(p,id);const full=[];
 while(true){const v=await stepExport(p);if(!v)break;assert.equal(v.proof,true);full.push(await saveVolume(p,v.name));if(v.final)break}
 assert.ok(full.length>=3&&!full.includes(incompleteFile));checks.push('new-set-complete');
 await select(p,full);
 await pauseAndKill('journey-restore-after-first-stage-commit',page=>restore(page,'dst',{hook:'prefix'}));
 p=await start();assert.deepEqual(await sourceProof(p,id),baseline);
 const prefix=await inspect(p,id,'dst');assert.equal(prefix.status,'BUILDING-PREFIX-VERIFIED');assert.equal(prefix.matchedStageCount,1);assert.equal(prefix.sourceDecodingProven,false);assert.equal(prefix.activationAuthorized,false);assert.equal(await stageCount(p,id,'dst'),1);assert.equal((await catalogue(p,'dst')).items.length,0);
 const orphaned=await spoolFiles(p);assert.ok(orphaned.length>=1);checks.push('one-stage-exact-prefix-not-listed');
 await select(p,full);
 await assert.rejects(restore(p,'dst'),/EXISTANTE/);assert.equal((await inspect(p,id,'dst')).matchedStageCount,1);checks.push('explicit-resume-required');
 // Make a separate deliberately damaged synthetic prefix. The genuine dst stays unchanged.
 await p.evaluate(async id=>{
  const s=store('src'),bad=store('bad');await bad.begin(await s.original(id),{selection:'track-0',explicit:true});await bad.append(id,await s.readStage(id,0),{explicit:true});
  const db=await req(indexedDB.open('cyclocoach-long-journeys-v1-fixture-r29c3-bad'));try{await new Promise((ok,no)=>{const tx=db.transaction('stages','readwrite'),st=tx.objectStore('stages'),r=st.get([id,0]);r.onsuccess=()=>st.put({...r.result,sha:'a'.repeat(64)},[id,0]);tx.oncomplete=ok;tx.onabort=no})}finally{db.close()}
 },id);
 await assert.rejects(restore(p,'bad',{resume:true}),/EMPREINTE|PREFIXE-DIVERGENT/);assert.equal(await stageCount(p,id,'bad'),1);const damaged=await p.evaluate(async id=>{const s=store('bad');return {meta:await s.meta(id),checkpoint:await s.readProgress(id)}},id);assert.equal(damaged.meta.status,'building');assert.equal(damaged.checkpoint,null);checks.push('corrupted-prefix-refused-before-append');
 const restored=await restore(p,'dst',{resume:true});assert.equal(restored.meta.status,'stored');assert.equal(restored.proof.sourceDecodingProven,true);assert.equal(restored.temporaryRemoved,true);assert.equal(restored.positionRequiresReconfirmation,true);assert.equal(restored.mapsRequirePreparation,true);assert.equal(restored.activationAuthorized,false);
 assert.deepEqual(await sourceProof(p,id,'dst'),baseline);assert.equal(await stageCount(p,id,'dst'),baseline.stageCount);assert.equal((await catalogue(p,'dst')).items.length,1);checks.push('exact-resume-without-duplicate-steps-and-with-checkpoint');
 assert.deepEqual(await spoolFiles(p),[]);checks.push('temporary-spool-removed');
 // A second destination is interrupted just after the atomic status+checkpoint commit.
 // On restart, reverify the committed copy and remove only the abandoned temporary spool.
 await select(p,full);
 await pauseAndKill('journey-restore-after-final-commit-before-return',page=>restore(page,'late',{hook:'commit'}));
 p=await start();assert.deepEqual(await sourceProof(p,id),baseline);
 const verified=await inspect(p,id,'late');assert.equal(verified.status,'STORED-REVERIFIED');assert.equal(verified.sourceDecodingProven,true);assert.equal(verified.activationAuthorized,false);
 const lateSpool=await spoolFiles(p);assert.ok(lateSpool.length>=1);
 const cleanup=await p.evaluate(()=>api.cleanupVolumeSpool({explicit:true}));assert.ok(cleanup.removed>=1);assert.deepEqual(await spoolFiles(p),[]);
 assert.deepEqual(await sourceProof(p,id,'late'),baseline);assert.equal(await stageCount(p,id,'late'),baseline.stageCount);assert.equal((await catalogue(p,'late')).items.length,1);checks.push('committed-copy-reverified-after-process-loss-and-spool-cleanup');
 await select(p,full);await assert.rejects(restore(p,'late',{resume:true}),/EXISTANTE/);assert.deepEqual(await sourceProof(p,id,'late'),baseline);checks.push('complete-copy-not-overwritten');
 assert.deepEqual(await sourceProof(p,id),baseline);checks.push('source-still-identical-after-three-real-kills');
 console.log(JSON.stringify({schema:'R29C3-journey-kill-report-v1',synthetic:true,offline:true,killSignal:'SIGKILL',kills,checks,files:full.length,points:baseline.pointCount,distanceKm:baseline.distanceM/1000,stages:baseline.stageCount,prefixStages:prefix.matchedStageCount,checkpointOrdinal:baseline.progress.ordinal,originalBytes:baseline.originalBytes,abandonedSpoolAfterPrefixKill:orphaned.length,activationAuthorized:false,navigationAuthorized:false}));
}finally{
 if(current){try{await current.browser?.close()}catch{};if(current.child.exitCode===null&&current.child.signalCode===null)try{process.kill(-current.child.pid,'SIGKILL')}catch{};await current.died.catch(()=>{})}
 await new Promise(ok=>server.close(ok));await rm(work,{recursive:true,force:true});
}

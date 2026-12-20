// Linux CI ONLY. Actual SIGKILL is sent exclusively to the process group of
// each private Chromium launched below, not any user browser or profile.
import http from 'node:http';import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';import {resolve,dirname,sep,join} from 'node:path';import {tmpdir} from 'node:os';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),require=createRequire((process.env.CYCLOCOACH_PLAYWRIGHT??process.cwd())+'/package.json'),{chromium}=require('playwright');
const work=await mkdtemp(join(tmpdir(),'ccai-r30d-')),sourceProfile=join(work,'source'),targetProfile=join(work,'target');
const server=http.createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;if(path==='/fixture'){res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8"><title>R30D synthetic recovery kill</title><input type="file" id="files" multiple>');return}
 const p=resolve(root,'.'+path);if(!p.startsWith(root+sep)||!p.endsWith('.mjs'))throw Error();res.setHeader('content-type','text/javascript');res.end(await readFile(p));
}catch{res.statusCode=404;res.end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port,wait=ms=>new Promise(ok=>setTimeout(ok,ms));
let current=null;const kills=[],checks=[],pass='fictional R30D fixture secret';
async function start(profile){
 await rm(join(profile,'DevToolsActivePort'),{force:true});
 const child=spawn(process.env.CYCLOCOACH_CHROMIUM??chromium.executablePath(),['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{detached:true,stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',x=>{stderr=(stderr+x.toString()).slice(-2500)});const died=new Promise((ok,no)=>{child.once('exit',(code,signal)=>ok({code,signal}));child.once('error',no)});
 current={child,died};let endpoint=null;
 for(let i=0;i<200;i++){if(child.exitCode!==null||child.signalCode!==null)throw Error('Chromium startup: '+stderr);try{const [port,path]=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).trim().split('\n');if(/^\d+$/.test(port)&&path?.startsWith('/devtools/browser/')){endpoint='ws://127.0.0.1:'+port+path;break}}catch{}await wait(50)}
 assert.ok(endpoint,'CDP endpoint');const browser=await chromium.connectOverCDP(endpoint),context=browser.contexts()[0];assert.ok(context);current.browser=browser;current.context=context;
 const page=await context.newPage();current.page=page;await page.goto(origin+'/fixture');await page.evaluate(async()=>{window.api={...await import('/origin-backup/snapshot-v3.mjs'),...await import('/origin-backup/empty-origin-preflight-v1.mjs'),...await import('/supplement/r30d-journaled-fixture.mjs')};window.req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>no(Error('IDB'))})});await context.setOffline(true);assert.equal(await page.evaluate(()=>navigator.onLine),false);return page
}
async function cleanStop(){const c=current,cdp=await c.browser.newBrowserCDPSession();await cdp.send('Browser.close').catch(()=>{});const ended=await Promise.race([c.died,new Promise(ok=>{const t=setTimeout(()=>ok(null),10000);t.unref()})]);assert.ok(ended,'clean browser exit');assert.equal(ended.signal,null);assert.equal(ended.code,0);current=null}
async function kill(label){const c=current;assert.ok(c?.child.pid>1&&c.child.exitCode===null&&c.child.signalCode===null);process.kill(-c.child.pid,'SIGKILL');const ended=await c.died;assert.equal(ended.signal,'SIGKILL');kills.push(label);current=null}
async function pauseAndKill(label,operation){
 const {context,page}=current,cdp=await context.newCDPSession(page);await cdp.send('Debugger.enable');const event=new Promise(ok=>cdp.once('Debugger.paused',ok));
 const pending=operation(page).then(()=>({finished:true}),e=>({finished:false,reason:String(e.message)}));
 const outcome=await Promise.race([event.then(e=>({paused:e})),pending.then(x=>({ended:x})),new Promise(ok=>{const t=setTimeout(()=>ok({timeout:true}),30000);t.unref()})]);
 assert.ok(outcome.paused,label+' before debugger pause: '+JSON.stringify(outcome.ended??outcome));assert.ok(outcome.paused.callFrames.length>0);await kill(label);assert.equal((await pending).finished,false);await wait(300)
}
const select=(p,files)=>p.locator('#files').setInputFiles(files);
const gate=p=>p.evaluate(()=>api.inspectFixtureRecoveryGate({explicit:true}));
const digest=p=>p.evaluate(async()=>{const s=await api.captureSnapshot({explicit:true,idleConfirmed:true});return {digest:await api.recoverySnapshotDigest(s.blob),rows:s.manifest.rowCount,databases:s.manifest.databases.filter(d=>d.version!==null).length}});
const startRestore=(p,phase='')=>p.evaluate(({pass,phase})=>api.beginJournaledFixtureRestore([...document.getElementById('files').files],pass,{explicit:true,fixtureOnly:true,exclusiveFixtureConfirmed:true,progress:(n,t,k)=>{if(phase&&k===phase&&(n===1||phase==='avant-validation-journal')){debugger;}}}),{pass,phase});
const rollback=(p,id,confirmation=id,killDuring=false)=>p.evaluate(({id,confirmation,killDuring})=>api.rollbackInterruptedFixture(id,{explicit:true,fixtureOnly:true,exclusiveFixtureConfirmed:true,confirmation,progress:(n,t,k)=>{if(killDuring&&n===1&&k==='rollback-fixture'){debugger;}}}),{id,confirmation,killDuring});
async function cleanTarget(p){
 return p.evaluate(async()=>{const names=(await indexedDB.databases()).map(x=>x.name).sort(),target=await api.inspectEmptyRecoveryTarget({explicit:true});const db=await req(indexedDB.open('unrelated-fixture'));let preserved;try{preserved=await new Promise((ok,no)=>{const t=db.transaction('sentinel','readonly'),r=t.objectStore('sentinel').get('key');t.oncomplete=()=>ok(r.result===17);t.onabort=()=>no(t.error)})}finally{db.close()}return {empty:target.empty,unrelatedPreserved:preserved&&localStorage.getItem('unrelated')==='keep',names}});
}
try{
 let p=await start(sourceProfile);
 await p.evaluate(async()=>{
  const a=indexedDB.open('CycloCoach',1);a.onupgradeneeded=()=>{const r=a.result.createObjectStore('rides',{keyPath:'id'});r.add({id:'ride',buffer:new Uint8Array(90000).fill(17).buffer});a.result.createObjectStore('settings',{keyPath:'id'}).add({id:'profile',value:'fiction'})};(await req(a)).close();
  const b=indexedDB.open('cyclocoach-r9k-independent-fits-v1',1);b.onupgradeneeded=()=>b.result.createObjectStore('fits').add({id:'f',bytes:new Uint8Array(90000).fill(23).buffer},'fixture');(await req(b)).close();
  localStorage.setItem('cyclocoach-known-ble-v1','fiction only');localStorage.setItem('CCAI-R28P-current-v1','fiction pointer');
 });
 await cleanStop();p=await start(sourceProfile);const baseline=await digest(p);assert.equal(baseline.databases,2);assert.equal(baseline.rows,3);
 const encoded=await p.evaluate(async pass=>{const out=[];for await(const v of api.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536})){const b=new Uint8Array(await v.file.arrayBuffer());let str='';for(let i=0;i<b.length;i+=32768)str+=String.fromCharCode(...b.subarray(i,i+32768));out.push(btoa(str))}return out},pass);
 const files=[];for(const [i,s] of encoded.entries()){const f=join(work,'volume-'+i+'.bin');await writeFile(f,Buffer.from(s,'base64'));files.push(f)}assert.ok(files.length>=3);await cleanStop();checks.push('source-durable-and-archive-complete');
 p=await start(targetProfile);await p.evaluate(async()=>{const r=indexedDB.open('unrelated-fixture',1);r.onupgradeneeded=()=>r.result.createObjectStore('sentinel').add(17,'key');(await req(r)).close();localStorage.setItem('unrelated','keep')});await cleanStop();
 p=await start(targetProfile);assert.equal((await gate(p)).status,'NO-JOURNAL');assert.equal((await cleanTarget(p)).empty,true);await select(p,files);
 await pauseAndKill('materialization-after-first-database',page=>startRestore(page,'materialisation-fixture'));
 p=await start(targetProfile);let g=await gate(p);assert.equal(g.status,'BLOCKED');assert.equal(g.journal.state,'BUILDING');assert.equal(g.mayOpenFixtureData,false);const firstId=g.journal.id;assert.equal((await cleanTarget(p)).empty,false);checks.push('partial-database-blocked-after-kill');
 // Simulate a conflicting creation after the interrupted fixture. It was not
 // in the actual create-intent list; rollback must refuse and preserve it.
 await p.evaluate(async()=>{const r=indexedDB.open('cyclocoach-r9k-independent-fits-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('conflict').add(29,'keep');(await req(r)).close()});
 await assert.rejects(rollback(p,firstId),/JOURNAL-CIBLE-CONFLIT/);assert.ok(await p.evaluate(async()=>{const db=await req(indexedDB.open('cyclocoach-r9k-independent-fits-v1'));const r=await req(db.transaction('conflict').objectStore('conflict').get('keep'));db.close();return r===29}));checks.push('unexpected-target-preserved');
 // Remove only this injected fixture conflict in the test harness.
 await p.evaluate(()=>req(indexedDB.deleteDatabase('cyclocoach-r9k-independent-fits-v1')));await assert.rejects(rollback(p,firstId,'wrong'),/CONFIRMATION-ROLLBACK/);
 await pauseAndKill('rollback-after-first-deletion',page=>rollback(page,firstId,firstId,true));
 p=await start(targetProfile);g=await gate(p);assert.equal(g.status,'BLOCKED');assert.equal(g.journal.state,'ROLLBACK');assert.equal(g.mayOpenFixtureData,false);checks.push('rollback-interrupted-stays-blocked');
 const recovered=await rollback(p,firstId);assert.equal(recovered.status,'READY-RETRY');const clean=await cleanTarget(p);assert.equal(clean.empty,true);assert.equal(clean.unrelatedPreserved,true);assert.equal(clean.names.length,2);checks.push('rollback-idempotent-clean-target');
 // Restart the full authenticated archive; stop AFTER complete reconstruction
 // and exact comparison but BEFORE saving the verified marker.
 await select(p,files);await pauseAndKill('after-exact-copy-before-verified-marker',page=>startRestore(page,'avant-validation-journal'));
 p=await start(targetProfile);g=await gate(p);assert.equal(g.status,'BLOCKED');assert.equal(g.journal.state,'BUILDING');assert.equal(g.mayOpenFixtureData,false);const completeBeforeMarker=await digest(p);assert.equal(completeBeforeMarker.rows,baseline.rows);assert.equal(completeBeforeMarker.databases,baseline.databases);checks.push('complete-row-count-not-authorization');
 await rollback(p,g.journal.id);assert.equal((await cleanTarget(p)).empty,true);await select(p,files.slice().reverse());const proof=await startRestore(p);assert.equal(proof.exactTargetSnapshot,true);assert.equal(proof.journalVerified,true);assert.equal(proof.activationAuthorized,false);assert.deepEqual(await digest(p),baseline);checks.push('full-archive-retry-exact');
 await cleanStop();p=await start(targetProfile);g=await gate(p);assert.equal(g.status,'FIXTURE-VERIFIED');assert.equal(g.mayOpenFixtureData,true);assert.equal(g.activationAuthorized,false);assert.deepEqual(await digest(p),baseline);checks.push('verified-marker-and-data-reopen-exact');
 await assert.rejects(rollback(p,g.journal.id),/JOURNAL-ROLLBACK-INTERDIT/);await select(p,files);await assert.rejects(startRestore(p),/JOURNAL-BLOQUE/);checks.push('verified-target-not-deleted-or-overwritten');
 await p.evaluate(async()=>{const db=await req(indexedDB.open('CycloCoach'));await new Promise((ok,no)=>{const t=db.transaction('settings','readwrite');t.objectStore('settings').put({id:'profile',value:'tampered-fixture'});t.oncomplete=ok;t.onabort=()=>no(t.error)});db.close()});
 const tampered=await gate(p);assert.equal(tampered.status,'REVIEW');assert.equal(tampered.mayOpenFixtureData,false);checks.push('verified-marker-alone-insufficient');
 await cleanStop();p=await start(sourceProfile);assert.deepEqual(await digest(p),baseline);checks.push('source-profile-unchanged');await cleanStop();
 console.log(JSON.stringify({schema:'R30D-synthetic-kill-recovery-v1',synthetic:true,offline:true,killSignal:'SIGKILL',kills,checks,files:files.length,restoredDatabases:baseline.databases,restoredRows:baseline.rows,androidValidated:false,realUserDataRestored:false,operationalRestoreAuthorized:false,activationAuthorized:false}));
}finally{if(current){if(current.child.exitCode===null&&current.child.signalCode===null)try{process.kill(-current.child.pid,'SIGKILL')}catch{};await current.died.catch(()=>{})}await new Promise(ok=>server.close(ok));await rm(work,{recursive:true,force:true})}

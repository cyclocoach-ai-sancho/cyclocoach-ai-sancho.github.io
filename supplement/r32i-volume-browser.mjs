// R32I: exact V3 capture/export, disk download, real R31G2 picker and offline isolated restore,
// then fresh browser process / same dedicated persistent test profile, full byte reread.
// Linux Chromium, synthetic data only. RSS sampled process-tree sum (shared pages may double count).
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm,stat} from 'node:fs/promises';
import {readdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,relative} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixtureRows} from './r32i-volume-fixture.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const multiplier=Number(process.argv[2]),rows=fixtureRows(multiplier).length,M=2**20,root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r32i-'));
const pass='synthetic only long password',sourceProfile=resolve(dir,'source-profile'),targetProfile=resolve(dir,'target-profile'),outside=[];
let origin,blocked=false,source,target,monitor,phase='setup';
const samples={},times={};
function phaseStart(k){phase=k;times[k]=performance.now()}
function phaseEnd(k){times[k]=Math.round(performance.now()-times[k])}
const server=createServer(async(req,res)=>{
 if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();
  if(p==='r32i-fixture.html'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><title>Synthetic fixture only</title>');return}
  const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
 }catch{res.writeHead(404);res.end('not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const path=origin+'/origin-backup/banc-r31g2/index.html';
function sampledRss(profile){
 const records=new Map(),roots=new Set();
 for(const pid of readdirSync('/proc').filter(x=>/^\d+$/.test(x))){
  try{const s=readFileSync('/proc/'+pid+'/status','utf8'),pp=s.match(/^PPid:\s+(\d+)/m)?.[1],rss=Number(s.match(/^VmRSS:\s+(\d+)/m)?.[1]??0)*1024;
   if(!pp)continue;records.set(pid,{pp,rss});
   if(readFileSync('/proc/'+pid+'/cmdline','utf8').split('\0').includes('--user-data-dir='+profile))roots.add(pid);
  }catch{}
 }
 if(!roots.size)return null;
 let changed=true;while(changed){changed=false;for(const [pid,r] of records)if(roots.has(r.pp)&&!roots.has(pid)){roots.add(pid);changed=true}}
 return [...roots].reduce((n,p)=>n+(records.get(p)?.rss??0),0);
}
async function startMonitor(ctx,page,profile){
 const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable');let busy=false;
 const tick=async()=>{if(busy)return;busy=true;const k=phase;
  try{const rss=sampledRss(profile),s=samples[k]??={rssSamples:0,maxBrowserRssBytes:0,heapSamples:0,maxPageJSHeapBytes:0};
   if(rss!==null){s.rssSamples++;s.maxBrowserRssBytes=Math.max(s.maxBrowserRssBytes,rss)}
   const {metrics}=await cdp.send('Performance.getMetrics'),heap=metrics.find(x=>x.name==='JSHeapUsedSize')?.value;
   if(Number.isFinite(heap)){s.heapSamples++;s.maxPageJSHeapBytes=Math.max(s.maxPageJSHeapBytes,heap)}
  }catch{}finally{busy=false}
 };
 await tick();const timer=setInterval(tick,250);
 return async()=>{clearInterval(timer);await cdp.detach().catch(()=>{})};
}
async function launch(profile){
 const c=await chromium.launchPersistentContext(profile,{headless:true,viewport:{width:360,height:740},serviceWorkers:'allow',acceptDownloads:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 c.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});return c;
}
async function wait(p,s){try{await p.getByText('R31G2 · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:420000})}catch(e){console.log('unexpected UI',await p.locator('#result').textContent(),await p.locator('#info').textContent(),await p.locator('#progress').textContent());throw e}}
try{
 source=await launch(sourceProfile);const p=source.pages()[0];await p.goto(origin+'/r32i-fixture.html');
 phaseStart('fixture');monitor=await startMonitor(source,p,sourceProfile);
 assert.deepEqual(await p.evaluate(async m=>(await import('/supplement/r32i-volume-fixture.mjs')).installFixture(m),multiplier),{rows,databases:7});
 phaseEnd('fixture');phaseStart('export');
 // The real R29Y generator captures live fixture DBs and compares source twice before closure.
 await p.evaluate(async pass=>{const {exportWithReceipt}=await import('/origin-backup/saved-copy-v1.mjs');window.fixtureExport=exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true})},pass);
 const files=[];let receipt=null,encryptedBytes=0;
 for(let i=0;;i++){
  assert.ok(i<100,'unexpected fixture volume count');
  const next=await p.evaluate(async()=>{const {done,value}=await window.fixtureExport.next();if(done)return {done:true};window.fixtureURL=URL.createObjectURL(value.file);return {done:false,final:value.final,name:value.name,receipt:value.receipt,verified:value.proof.localReadbackVerified}});
  if(next.done){assert.ok(receipt);break}assert.equal(next.verified,true);
  const event=p.waitForEvent('download',{timeout:60000});
  await p.evaluate(name=>{const a=document.createElement('a');a.href=window.fixtureURL;a.download=name;document.body.append(a);a.click();a.remove()},next.name);
  const dl=await event,f=resolve(dir,'encrypted-'+String(i).padStart(3,'0')+'.ccav');await dl.saveAs(f);await dl.delete();await p.evaluate(()=>{URL.revokeObjectURL(window.fixtureURL);window.fixtureURL=null});
  files.push(f);encryptedBytes+=(await stat(f)).size;if(next.final)receipt=next.receipt;
 }
 assert.equal(files.length,Math.ceil(119.75*multiplier/8)+1);assert.equal(receipt.volumeCount,files.length-1);
 // Independently recompute the receipt fingerprint from the downloaded encrypted closing bytes.
 const fin=await readFile(files.at(-1)),hashes=[];for(let i=0;i<fin.length;i+=4*M)hashes.push(createHash('sha256').update(fin.subarray(i,i+4*M)).digest('hex'));
 assert.equal(createHash('sha256').update(JSON.stringify({version:1,size:fin.length,hashes})).digest('hex'),receipt.closingFingerprint);
 phaseEnd('export');await monitor();monitor=null;await source.close();source=null;await rm(sourceProfile,{recursive:true,force:true});
 console.log('export',JSON.stringify({multiplier,rows,encryptedBytes,files:files.length,elapsedMs:times.export}));
 target=await launch(targetProfile);const q=target.pages()[0];await q.addInitScript(()=>{Response.prototype.blob=async()=>{throw new TypeError('Failed to fetch')}});
 await q.goto(path);await wait(q,'CACHE-A-PREPARER');await q.getByRole('button',{name:'Préparer les ressources hors connexion',exact:true}).click();await wait(q,'SELECTION');
 await target.setOffline(true);blocked=true;phaseStart('intake');monitor=await startMonitor(target,q,targetProfile);
 // Deliberately reversed selection, and remove external files after intake.
 await q.locator('#files').setInputFiles(files.slice().reverse());
 await q.getByText(new RegExp('^'+files.length+' fichier\\(s\\) reçu')).waitFor({timeout:180000});await wait(q,'SELECTION');
 await q.getByText(/Sauvegarde volumineuse/).waitFor({timeout:10000});
 assert.ok(await q.locator('#budget').isVisible());
 const budget=await q.evaluate(async bytes=>(await import('/origin-backup/backup-budget-v1.mjs')).inspectRestoreBudget(bytes),encryptedBytes);
 assert.equal(budget.volumeWarning,true);assert.equal(budget.limitEnforced,false);
 for(const f of files)await rm(f);
 phaseEnd('intake');phaseStart('restore');await q.locator('#confirmed').check();await q.locator('#password').fill(pass);await q.getByRole('button',{name:'Vérifier et restaurer la copie',exact:true}).click();await wait(q,'RESTAURATION-ISOLEE-OK');
 assert.match(await q.locator('#info').textContent(),new RegExp('V3 : '+rows+' enregistrements et 7 base'));
 const result=await q.evaluate(async rows=>{
  const mod=await import('/origin-backup/selected-restore-readable-v1.mjs'),list=await mod.listAllRecoveryCandidates({explicit:true}),root=await navigator.storage.getDirectory(),intake=await root.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1'),spool=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let ni=0,ns=0;for await(const _ of intake.entries())ni++;for await(const _ of spool.entries())ns++;
  const known=(await import('/origin-backup/inventory-v3.mjs')).DATABASES.map(x=>x.name);
  return {verified:list.length===1&&list[0].status==='VERIFIED'&&list[0].storedRows===rows,intakeEmpty:ni===0,spoolEmpty:ns===0,noOperationalDB:!(await indexedDB.databases()).some(x=>known.includes(x.name)),offline:!navigator.onLine,mobileWidth:document.documentElement.scrollWidth<=innerWidth};
 },rows);
 assert.ok(Object.values(result).every(Boolean));phaseEnd('restore');await monitor();monitor=null;await target.close();target=null;
 console.log('restore',JSON.stringify({multiplier,rows,elapsedMs:times.restore,...result}));
 // A new Chromium process, same deliberately isolated normal profile. Not incognito,
 // not reinstalling Android PWA. No plaintext temporary spool or input files remain.
 target=await launch(targetProfile);await target.setOffline(true);const again=target.pages()[0];await again.goto(path,{waitUntil:'domcontentloaded'});await again.waitForFunction(()=>!!navigator.serviceWorker.controller);
 // Test helper is not in the service-worker allowlist. It must not be fetched in
 // the offline context: supply only its deterministic value recipe in the evaluation.
 phaseStart('restartReadback');monitor=await startMonitor(target,again,targetProfile);
 const expected=fixtureRows(multiplier);
 const after=await again.evaluate(async expected=>{
  const {STAGING,LOCAL_KEYS,DATABASES}=await import('/origin-backup/inventory-v3.mjs'),{listRecoveryCandidates}=await import('/origin-backup/recovery-v3.mjs'),{encodeRecord}=await import('/origin-backup/record-v3.mjs'),{assertExactBlob}=await import('/coach-route-forecast/long-distance/verified-seal-v1.mjs');
  const l=await listRecoveryCandidates({explicit:true});if(l.length!==1||l[0].status!=='VERIFIED'||l[0].storedRows!==expected.length)throw Error('CANDIDATE');
  const id=l[0].id,db=await new Promise((ok,no)=>{const r=indexedDB.open(STAGING);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const read=(name,key)=>new Promise((ok,no)=>{const t=db.transaction(name,'readonly'),r=t.objectStore(name).get(key);t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)});
  const M=2**20;let compared=0,bytes=0;
  try{
   const candidate=await read('candidates',id);if(!candidate.manifest.local.some(k=>k.key===LOCAL_KEYS[0]&&k.present&&k.value==='synthetic-settings-v1'))throw Error('SETTINGS');
   for(const [i,x] of expected.entries()){
    const s=await read('rows',[id,i]);if(s?.database!==x.database||s.store!==x.store||s.key!==x.key||s.ordinal!==i)throw Error('ROW');
    const v={synthetic:true,ordinal:9*x.unit+x.slot};
    if(x.slot===1)v.archive=new Blob([new Uint8Array(32*M).fill(17+x.unit)],{type:'application/zip'});
    if(x.slot===3)v.file=new File([new Uint8Array(71.75*M).fill(33+x.unit)],'fiction-'+x.unit+'.fit',{lastModified:12345+x.unit,type:'application/octet-stream'});
    if(x.slot===4)v.buffer=new Uint8Array(16*M).fill(9+x.unit).buffer;
    const original=encodeRecord([x.key,v]);await assertExactBlob(original,encodeRecord([s.key,s.value]));bytes+=original.size;compared++;
   }
  }finally{db.close()}
  return {compared,bytes,settingsExact:true,noOperationalDB:!(await indexedDB.databases()).some(x=>DATABASES.some(d=>d.name===x.name)),offline:!navigator.onLine};
 },expected);
 assert.equal(after.compared,rows);assert.ok(after.settingsExact&&after.noOperationalDB&&after.offline);phaseEnd('restartReadback');await monitor();monitor=null;
 assert.deepEqual(outside,[]);assert.ok(['export','intake','restore','restartReadback'].every(k=>samples[k]?.rssSamples>0&&samples[k]?.heapSamples>0),'RAM sampling unavailable');
 console.log('R32I_REPORT '+JSON.stringify({schema:'R32I-synthetic-browser-volume-v1',multiplier,fixtureBinaryBytes:119.75*M*multiplier,encryptedBytes,files:files.length,rows,databases:7,elapsedMs:times,memorySamples:samples,memoryLabel:'Max sampled Linux Chromium process-tree RSS sum, shared pages may be counted multiple times; JSHeapUsedSize page sample only. Neither is exact peak or Android RAM.',budget,...result,afterRestart:after,persistentNormalProfileRestart:true,externalRequests:0,androidValidated:false,androidReinstallValidated:false,driveVerified:false,liveRestorePerformed:false,activationAuthorized:false}));
}finally{await monitor?.();await source?.close();await target?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}

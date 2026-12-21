// Real Chromium mobile-width bank: synthetic file/storage + GPS simulation.
// Production-named sentinel records and spool in same origin must remain exact.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),outside=[],checks=[];let origin,blocked=false,browser,context;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if((u.search&&!['native-activity/banc-r32ae/index.html','native-activity/ouvrir-r32ae.html'].includes(p))||relative(root,absolute).startsWith('..'))throw Error();if(p==='fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Sentinel fixture</title>');return}const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const path=origin+'/native-activity/banc-r32ae/index.html',wait=async(p,s)=>{try{await p.getByText('R32AE · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:90000});console.log('fixture: '+s)}catch(e){console.log('fixture: unexpected UI state',await p.locator('#result').textContent(),await p.locator('#info').textContent(),await p.locator('#progress').textContent());throw e}},go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click();
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});context=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',geolocation:{latitude:49.001,longitude:.001,accuracy:3},permissions:['geolocation']});context.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});
 await context.addInitScript(()=>{
  const open=IDBFactory.prototype.open,remove=IDBFactory.prototype.deleteDatabase,get=Storage.prototype.getItem,set=Storage.prototype.setItem;
  window.audit={opens:[],deletes:[],reads:[],writes:[],rawOpen:open,rawGet:get};
  IDBFactory.prototype.open=function(n,...args){audit.opens.push(n);return open.call(this,n,...args)};
  IDBFactory.prototype.deleteDatabase=function(n,...args){audit.deletes.push(n);return remove.call(this,n,...args)};
  Storage.prototype.getItem=function(k){audit.reads.push(k);return get.call(this,k)};
  Storage.prototype.setItem=function(k,v){audit.writes.push(k);return set.call(this,k,v)}
 });
 const probe=await context.newPage();await probe.goto(path+'?utm_source=chatgpt.com');await wait(probe,'BANC-VERROUILLE');assert.equal(await probe.locator('#go').isDisabled(),true);
 await probe.goto(origin+'/native-activity/ouvrir-r32ae.html?utm_source=chatgpt.com&ref=example');
 const [clean]=await Promise.all([context.waitForEvent('page'),probe.getByRole('link',{name:'Ouvrir le banc R32AE'}).click()]);
 await wait(clean,'CACHE-A-PREPARER');assert.equal(clean.url(),path);assert.equal(await clean.evaluate(()=>window.opener===null&&window.top===window.self),true);
 assert.equal(await clean.getByRole('button',{name:'Préparer les ressources'}).isEnabled(),true);
 assert.deepEqual(await clean.evaluate(async()=>({dbs:(await indexedDB.databases()).length,caches:(await caches.keys()).length,storage:localStorage.length,opens:audit.opens})),{dbs:0,caches:0,storage:0,opens:[]});
 assert.ok(await probe.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await probe.close();await clean.close();checks.push('entry-query-lock-reproduction-clean-new-tab-no-storage');
 const p=await context.newPage();await p.goto(origin+'/fixture.html');
 await p.evaluate(async()=>{
  const r=indexedDB.open('cyclocoach-native-activities-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('sentinel').add({private:'unchanged'},'key');await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});
  localStorage.setItem('CCAI-R28P-current-v1','sentinel-setting');localStorage.setItem('cyclocoach-known-ble-v1',JSON.stringify({heart:null,cadence:null}));
  const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1',{create:true}),handle=await dir.getFileHandle('stage-00000000000000000000000000000000.tmp',{create:true}),w=await handle.createWritable();await w.write('private-spool-sentinel');await w.close()
 });
 await p.goto(path);await wait(p,'CACHE-A-PREPARER');await go(p,'Préparer les ressources');await wait(p,'COUPER-INTERNET');assert.equal(await p.locator('#go').isDisabled(),true);
 const assets=await p.evaluate(async()=>{const name=(await caches.keys()).find(x=>x.startsWith('cyclocoach-native-r32ae-v1-'));return (await(await caches.open(name)).keys()).length});
 blocked=true;await context.setOffline(true);await go(p,'Recharger hors connexion');await wait(p,'CACHE-OK');checks.push('exact-offline-reload');
 await go(p,'Lancer le contrôle local');await wait(p,'CAPTEURS-PRETS');assert.match(await p.locator('#proof').textContent(),/4\/4 configurations simulées/);assert.match(await p.locator('#proof').textContent(),/nettoyage confirmé/);
 const initial=await p.evaluate(async()=>({opens:[...audit.opens],deletes:[...audit.deletes],reads:[...audit.reads],writes:[...audit.writes],dbs:(await indexedDB.databases()).map(x=>x.name)}));
 assert.ok(initial.opens.length>0&&initial.deletes.length===4);assert.ok([...initial.opens,...initial.deletes].every(n=>/^cc-origin-r21q-r32ae-[a-f0-9-]+-(journal|rapports|parcours|copie)$/.test(n)));assert.deepEqual(initial.dbs,['cyclocoach-native-activities-v1']);assert.deepEqual(initial.reads,[]);assert.deepEqual(initial.writes,[]);checks.push('synthetic-V6-four-configurations-no-production-read-write-cleanup');
 assert.equal(await p.locator('#go').isDisabled(),true);await p.locator('#atRest').check();await go(p,'Observer le GPS et les capteurs');await wait(p,'OBSERVATION');await context.setGeolocation({latitude:49.002,longitude:.001,accuracy:3});await p.getByText('GPS : position disponible',{exact:true}).waitFor({timeout:15000});
 assert.equal(await p.locator('#heart').textContent(),'—');assert.equal(await p.locator('#cadence').textContent(),'—');await go(p,'Terminer le contrôle');await wait(p,'FIN-CONTROLE');assert.match(await p.locator('#proof').textContent(),/GPS : observé/);assert.match(await p.locator('#proof').textContent(),/Cadence : non observé/);
 const result=await p.evaluate(async()=>{
  const opens=[...audit.opens],deletes=[...audit.deletes],reads=[...audit.reads],writes=[...audit.writes],db=await new Promise((ok,no)=>{const r=audit.rawOpen.call(indexedDB,'cyclocoach-native-activities-v1');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  let original;try{original=await new Promise((ok,no)=>{const r=db.transaction('sentinel').objectStore('sentinel').get('key');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}finally{db.close()}
  const root=await navigator.storage.getDirectory(),main=await root.getDirectoryHandle('cyclocoach-volume-spool-v1'),h=await main.getFileHandle('stage-00000000000000000000000000000000.tmp'),spool=await(await h.getFile()).text();
  const testParent=await root.getDirectoryHandle('cc-origin-r21q-r32ae-dry-v1');let remnants=0;for await(const _ of testParent.entries())remnants++;
  return {opens,deletes,reads,writes,original,spool,remnants,setting:audit.rawGet.call(localStorage,'CCAI-R28P-current-v1'),proof:document.getElementById('proof').textContent,viewport:document.documentElement.scrollWidth<=innerWidth,offline:!navigator.onLine,dbs:(await indexedDB.databases()).map(x=>x.name)}
 });
 assert.deepEqual(result.opens,initial.opens);assert.deepEqual(result.deletes,initial.deletes);assert.deepEqual(result.reads,['cyclocoach-known-ble-v1']);assert.deepEqual(result.writes,[]);assert.deepEqual(result.original,{private:'unchanged'});assert.equal(result.spool,'private-spool-sentinel');assert.equal(result.setting,'sentinel-setting');assert.equal(result.remnants,0);assert.deepEqual(result.dbs,['cyclocoach-native-activities-v1']);assert.equal(result.viewport,true);assert.equal(result.offline,true);assert.deepEqual(outside,[]);checks.push('simulated-GPS-observed-no-physical-measurement-stored-sentinels-exact');
 console.log(JSON.stringify({status:'R32AE-BROWSER-OK',checks,assets,proof:result.proof,syntheticDatabasesRemoved:initial.deletes.length,privateRecordUnchanged:true,privateSpoolUnchanged:true,privateSettingUnchanged:true,privateDatabaseOpens:0,externalRequests:outside.length,androidValidated:false,physicalSensorsValidated:false,actualActivityCreated:false,activationAuthorized:false}));
}finally{await context?.close();await browser?.close();await new Promise(r=>server.close(r))}

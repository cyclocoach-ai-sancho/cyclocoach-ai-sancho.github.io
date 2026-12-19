import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
import {collect,content} from '../history-offline-r26g/generate-manifest.mjs';
// Synthetic browser copies only, never actual cyclist data. This fixture uses a real loopback
// HTTP server and a real service worker. Only the exact-origin UI guards are rewritten to
// loopback; a corresponding manifest is generated for those two test-only bytes.
async function exportCandidates(p){
 return p.evaluate(async()=>{
  const results=[];
  for(const {name,version} of (await indexedDB.databases()).sort((a,b)=>a.name.localeCompare(b.name))){
   const db=await new Promise((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=no});
   const store=db.objectStoreNames[0];
   const v=await new Promise((ok,no)=>{const t=db.transaction(store,'readonly'),s=t.objectStore(store),r=s.get('candidate'),keys=s.getAllKeys();t.oncomplete=()=>{if(keys.result.length!==1||keys.result[0]!=='candidate')no(Error('FIXTURE'));else ok(r.result)};t.onabort=no});db.close();
   if(v.blob instanceof Blob)v.blob={fixtureBlob:true,type:v.blob.type,bytes:Array.from(new Uint8Array(await v.blob.arrayBuffer()))};
   results.push({name,version,store,v});
  }return results;
 });
}
export async function exerciseOffline(browser,source,root){
 const records=await exportCandidates(source);assert.equal(records.length,4);
 let origin,manifest,network=0,isolated=false;const requestLog=[],headerLog=[];const localRead=async path=>{
  const b=await readFile(resolve(root,path));
  if(path==='history-offline-r26g/ui.mjs'||path==='history-offline-setup/setup.mjs'){
   const s=b.toString();assert.ok(s.includes("location.origin==='https://cyclocoach-ai-sancho.github.io'"));
   return Buffer.from(s.replace("location.origin==='https://cyclocoach-ai-sancho.github.io'","location.origin==="+JSON.stringify(origin)));
  }return b;
 };
 const server=createServer(async(req,res)=>{
  network++;requestLog.push(req.url);headerLog.push({path:req.url,method:req.method,dest:req.headers["sec-fetch-dest"],worker:req.headers["service-worker"],isolated});if(isolated){res.writeHead(503);res.end('Offline test server blocked');return}
  try{
   const u=new URL(req.url,origin),path=u.pathname.slice(1);
   if(u.search||relative(root,resolve(root,path)).startsWith('..'))throw Error();
   const bytes=path==='seed.html'?Buffer.from('<!doctype html><title>Synthetic seed</title>'):path==='history-offline-r26g/manifest.mjs'?Buffer.from(manifest):await localRead(path);
   res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});
 origin='http://127.0.0.1:'+server.address().port;manifest=content(await collect(localRead));
 const name=JSON.parse(manifest.match(/export const cacheName=(.*);/)[1]),ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});
 let debugPage;
 try{
  let outside=0;ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside++});
  const p=debugPage=await ctx.newPage(),setup=origin+'/history-offline-setup/index.html',url=origin+'/history-offline-r26g/index.html';
  p.on('pageerror',e=>console.error('OFFLINE PAGE ERROR',e.message));
  await p.goto(origin+'/seed.html');
  await p.evaluate(async records=>{
   for(const {name,version,store,v} of records){
    if(v.blob?.fixtureBlob)v.blob=new Blob([new Uint8Array(v.blob.bytes)],{type:v.blob.type});
    await new Promise((ok,no)=>{const r=indexedDB.open(name,version);r.onupgradeneeded=()=>r.result.createObjectStore(store).put(v,'candidate');r.onsuccess=()=>{r.result.close();ok()};r.onerror=no});
   }
   const other=await caches.open('fixture-unrelated-cache');await other.put('/other',new Response('untouched'));
  },records);
  const before=await exportCandidates(p);assert.deepEqual(before,records);
  await p.goto(setup);await p.getByRole('button',{name:'Préparer le bilan hors connexion'}).click();await p.getByText('R26G · CACHE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:120000});
  await p.getByRole('button',{name:'Ouvrir la page du bilan'}).click();await p.waitForURL(url);await p.getByText('R26G · CACHE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
  assert.equal(await p.evaluate(()=>!!navigator.serviceWorker.controller),true);
  assert.ok((await p.locator('#info').textContent()).includes('78 ressources vérifiées'));
  // Let browser-native registration/update traffic started by the online navigation finish
  // before beginning the measured offline interval. The server independently blocks any
  // requests during the interval; an unexpected application request fails with its exact path.
  const enterOffline=async()=>{await p.waitForLoadState('networkidle');await ctx.setOffline(true);await new Promise(r=>setTimeout(r,700));assert.equal(await p.evaluate(()=>navigator.onLine),false);isolated=true;return network};
  // Chromium CDP offline emulation occasionally leaves its own service-worker update request
  // outside the emulated page target. The server independently rejects EVERY request while
  // isolated, including this browser-managed static update. Do not waive any app fetch.
  const noNetwork=count=>{
   const traffic=headerLog.slice(count),native=traffic.filter(r=>r.isolated&&r.method==='GET'&&r.dest==='serviceworker'&&((r.path==='/history-offline-r26g/sw.mjs'&&r.worker==='script')||(r.path==='/history-offline-r26g/manifest.mjs'&&!r.worker)));
   assert.equal(network-count,traffic.length);assert.equal(traffic.length-native.length,0,'Unexpected offline application requests: '+JSON.stringify(traffic.filter(r=>!native.includes(r))));
   if(native.length)console.log('RESULT-OFFLINE browser-managed service worker update attempts blocked with 503; no application requests:',JSON.stringify(native));
  };
  const onlineCount=await enterOffline();await p.reload();await p.getByText('R26G · CACHE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
  await p.getByRole('button',{name:'Ouvrir mon bilan hors connexion'}).click();await p.getByText('R26G · HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
  assert.ok((await p.locator('#scope').textContent()).includes('3 activité(s) primaire(s) vérifiée(s)'));
  assert.ok((await p.locator('#slopes').textContent()).includes('Pente et altitude proches'));
  await p.locator('#kind').selectOption('indoor');await p.getByText('R26G · HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
  assert.ok((await p.locator('#sessions').textContent()).includes('Aucune activité enregistrée'));
  noNetwork(onlineCount);assert.equal(outside,0);assert.deepEqual(await exportCandidates(p),before);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // Corrupt a single public resource in this disposable test cache; refuse without a silent network fallback.
  await p.evaluate(async name=>{const c=await caches.open(name);await c.put('/history-offline-r26g/worker.mjs',new Response('altered'))},name);
  await p.reload();await p.getByText('R26G · REVIEW-CACHE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});noNetwork(onlineCount);
  isolated=false;await ctx.setOffline(false);await p.goto(setup);await p.getByRole('button',{name:'Préparer le bilan hors connexion'}).click();await p.getByText('R26G · CACHE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:120000});
  assert.equal(await p.evaluate(async()=>await (await (await caches.open('fixture-unrelated-cache')).match('/other')).text()),'untouched');assert.deepEqual(await exportCandidates(p),before);
  await p.getByRole('button',{name:'Ouvrir la page du bilan'}).click();await p.waitForURL(url);await p.getByText('R26G · CACHE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
  const repairedCount=await enterOffline();await p.reload();await p.getByText('R26G · CACHE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});await p.getByRole('button',{name:'Ouvrir mon bilan hors connexion'}).click();await p.getByText('R26G · HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});noNetwork(repairedCount);assert.equal(outside,0);assert.deepEqual(await exportCandidates(p),before);
  console.log('RESULT-UI R26G real service worker, 78 authenticated static files, offline reload and actual FIT comparison, corrupted resource refused and isolated repair, four copies unchanged and no application request or successful server response offline');
 }catch(e){console.error("OFFLINE DEBUG",JSON.stringify(headerLog.slice(-16)),debugPage?await debugPage.locator("body").innerText({timeout:2000}).catch(()=>"-"):"-",debugPage?await debugPage.evaluate(()=>navigator.onLine).catch(()=>null):null);throw e}finally{await ctx.close();server.closeAllConnections();await new Promise(ok=>server.close(ok))}
}


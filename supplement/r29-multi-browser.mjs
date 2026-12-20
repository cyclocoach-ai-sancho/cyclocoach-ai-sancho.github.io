import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
import {collect,content} from '../coach-route-forecast/session/v9/generate-manifest.mjs';
import {collect as collectOld,content as contentOld} from '../coach-route-forecast/session/generate-manifest.mjs';
export async function exerciseR29Multi(browser,root){
 let origin,manifest,oldManifest,blocked=false;const traffic=[];
 const oldScope='coach-route-forecast/session/',scope=oldScope+'v9/',prep='coach-route-forecast/prepare-r29-multi.html';
 const localRead=async path=>{
  if(path==='coach-map-storage/storage.mjs')return Buffer.from(`
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}],[3,{lat:48.03,lon:2.03}],[4,{lat:48,lon:2.03}]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
export const mapStore={readGraph:async()=>({status:'VERIFIED',view:{knownArchive:true,directedEdges:4},graph})};
`);
  if(path==='coach-route-forecast/worker-session-v2.mjs')return Buffer.from(`
import {run} from './view-session-v1.mjs';
import {mapStore} from '../coach-map-storage/storage.mjs';
import {propose,sportFixture} from '../coach-training-terrain/view.mjs';
const date='2026-12-20',refs=propose({asOf:date,basis:'REFERENCE-HISTORIQUE',caution:'AUCUNE-ALERTE-DECLAREE',speedKmh:null,target:null,observedMinutes:null,trainingPrescribed:false,activationAuthorized:false},{asOf:date,from:'2026-11-08',roadCount:0,covered:0,days:[],activationAuthorized:false});
self.onmessage=async({data})=>{const map=await mapStore.readGraph();const v=run(map.graph,data.items,refs);self.postMessage({...v,status:'OK',refs,reference:{schema:'R27G-speed-reference-v1',activationAuthorized:false,speed:null,days:0,referenceDate:null},altCoverage:{rides:0,records:0,valid:0,descriptive:0,strict:0,modes:{strict:0,'provisional-interior':0,'conditional-candidate':0,'declared-only':0}},fixture:data.type==='read'?sportFixture():null,mode:data.type})};
`);
  const b=await readFile(resolve(root,path));if(path===scope+'ui.mjs'||path===oldScope+'ui.mjs'||path==='coach-route-forecast/ui-session-r29-multi-v1.mjs')return Buffer.from(b.toString().replace("location.origin==='https://cyclocoach-ai-sancho.github.io'","location.origin==="+JSON.stringify(origin)));return b;
 };
 const server=createServer(async(req,res)=>{traffic.push({path:req.url,blocked,method:req.method,dest:req.headers['sec-fetch-dest'],worker:req.headers['service-worker']});if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1);if(u.search||relative(root,resolve(root,path)).startsWith('..'))throw Error();
   const bytes=path===scope+'manifest.mjs'?Buffer.from(manifest):path===oldScope+'manifest.mjs'?Buffer.from(oldManifest):await localRead(path);
   res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;manifest=content(await collect(localRead));oldManifest=contentOld(await collectOld(localRead));
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});let p;try{
 await ctx.addInitScript(()=>{if(globalThis.ServiceWorker)ServiceWorker.prototype.postMessage=function(){throw Error('MessageChannel deliberately unavailable')}});
 const outside=[];ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});
 p=await ctx.newPage();p.on('pageerror',e=>console.error('SESSION PAGE ERROR',e.message));
 await p.goto(origin+'/'+prep);
 const codes={ready:'R29A5 · SESSION-PREPAREE-OK · NON-ACTIVE',compare:'R29A5 · METEO-PARCOURS-OK · NON-ACTIVE',gpx:'R29A5 · GPX-METEO-PARCOURS-OK · NON-ACTIVE'};
 const input=await p.evaluate(async()=>{
  const base='/coach-route-forecast/session/',{cacheName}=await import(base+'v9/install-observed-v1.mjs'),{makePackage,sha}=await import(base+'package-r29-multi-v1.mjs'),{save}=await import(base+'storage-r29-multi-v1.mjs'),{KNOWN_ARCHIVE}=await import('/coach-map-review/view.mjs');
  const gp=Array.from({length:41},(_,i)=>({lat:48+.03*i/40,lon:2,ele:null}));
  const xml='<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'+gp.map(x=>'<trkpt lat="'+x.lat+'" lon="'+x.lon+'"/>').join('')+'</trkseg></trk></gpx>';
  const bytes=new TextEncoder().encode(xml),blob=new Blob([bytes],{type:'application/gpx+xml'}),originalDigest=await sha(bytes);
  const a=await makePackage({source:'imported',item:{type:'trace',segments:[gp]},original:blob,traceIndex:0,originalDigest,mapDigest:KNOWN_ARCHIVE,cacheRevision:cacheName});
  let badOriginal=false;try{await makePackage({source:'imported',item:{type:'trace',segments:[gp]},original:blob,traceIndex:0,originalDigest:'a'.repeat(64),mapDigest:KNOWN_ARCHIVE,cacheRevision:cacheName})}catch{badOriginal=true}
  let noConsent=false;try{await save(a,cacheName)}catch{noConsent=true}
  const old=await navigator.serviceWorker.register(base+'sw.mjs',{scope:base,type:'module',updateViaCache:'none'});await new Promise((ok,no)=>{const timer=setTimeout(()=>{clearInterval(tick);no(Error('old worker'))},20000),tick=setInterval(()=>{if(old.active?.state==='activated'){clearInterval(tick);clearTimeout(timer);ok()}},100)});const {cacheName:oldCache}=await import(base+'manifest.mjs');
  const unrelated=await caches.open('fixture-unrelated-session');await unrelated.put('/unrelated',new Response('untouched'));
  return {xml,cacheName,oldCache,originalDigest,badOriginal,noConsent};
 });
 assert.ok(input.badOriginal&&input.noConsent);
 await p.getByRole('button',{name:'Comparer et préparer un parcours'}).click();await p.getByText(codes.compare,{exact:true}).waitFor({timeout:30000});
 await p.getByRole('button',{name:'Préparer ce parcours hors connexion'}).click();await p.getByText(codes.ready,{exact:true}).waitFor({timeout:60000});assert.ok((await p.locator('#summary').textContent()).includes('Boucle générée'));
 const generated=p.url().split('#')[1],url=p.url().split('#')[0];assert.match(generated,/^[0-9a-f]{64}$/);
 await p.goto(origin+'/'+prep);await p.getByRole('button',{name:'Comparer et préparer un parcours'}).click();await p.getByText(codes.compare,{exact:true}).waitFor({timeout:30000});
 await p.locator('#file').setInputFiles({name:'ouvert.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(input.xml)});
 await p.getByRole('button',{name:'Comparer mes GPX et préparer la météo'}).click();await p.getByText(codes.gpx,{exact:true}).waitFor({timeout:30000});
 const importedRow=p.locator('#routes article').filter({hasText:'GPX importé'});await importedRow.getByRole('button',{name:'Préparer ce parcours hors connexion'}).click();await p.getByText(codes.ready,{exact:true}).waitFor({timeout:60000});
 const imported=p.url().split('#')[1];assert.match(imported,/^[0-9a-f]{64}$/);assert.notEqual(imported,generated);
 const records={...input,generated,imported,url};
 await p.goto(url+'#'+generated);await p.reload();await p.getByText(codes.ready,{exact:true}).waitFor({timeout:30000});
 await p.waitForLoadState('networkidle');await ctx.setOffline(true);await new Promise(r=>setTimeout(r,700));blocked=true;const count=traffic.length;
 await p.reload();await p.getByText('R29A5 · SESSION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.getByRole('button',{name:'Simuler le parcours hors connexion'}).click();await p.getByText('R29A5 · SIMULATION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.goto(records.url+'#'+records.imported);await p.reload();await p.getByText('R29A5 · SESSION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#summary').textContent()).includes('itinéraire ouvert'));
 await p.getByRole('button',{name:'Simuler le parcours hors connexion'}).click();await p.getByText('R29A5 · SIMULATION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await ctx.grantPermissions(['geolocation'],{origin});await ctx.setGeolocation({latitude:48,longitude:2,accuracy:3});
 await p.getByRole('button',{name:'Observer le GPS à l’arrêt'}).click();await p.locator('#gpsInfo').filter({hasText:'Observation :'}).waitFor({timeout:15000});
 await p.getByRole('button',{name:'Arrêter l’observation GPS'}).click();assert.match(await p.locator('#gpsInfo').textContent(),/Observation arrêtée/);
 await p.evaluate(()=>{const devices=[0x180d,0x1816].map((service,i)=>{const device=new EventTarget();device.id='fixture-private-'+i;const char=new EventTarget();let ticks=0,rev=0,interval;char.startNotifications=async()=>{interval=setInterval(()=>{let a;if(i===0)a=new Uint8Array([0,105]);else{a=new Uint8Array(5);a[0]=2;const d=new DataView(a.buffer);d.setUint16(1,++rev,true);d.setUint16(3,ticks=(ticks+1024)%65536,true)}char.value=new DataView(a.buffer);char.dispatchEvent(new Event('characteristicvaluechanged'))},1000);return char};device.gatt={connected:false,connect:async()=>{device.gatt.connected=true;return device.gatt},disconnect:()=>{device.gatt.connected=false;clearInterval(interval)},getPrimaryService:async()=>({getCharacteristic:async()=>char})};return device});Object.defineProperty(navigator,'bluetooth',{value:{getDevices:async()=>devices,requestDevice:async({filters})=>devices[filters[0].services[0]===0x180d?0:1]}});localStorage.removeItem('cyclocoach-known-ble-v1')});
 await p.getByRole('button',{name:'Préparer le diagnostic terrain passif'}).click();await p.getByRole('button',{name:'Tester le bip hors connexion'}).click();await p.getByRole('button',{name:'J’ai entendu le bip'}).click();await p.getByRole('button',{name:'Autoriser le capteur cardiaque'}).click();await p.getByRole('button',{name:'Autoriser le capteur cadence'}).click();
 assert.equal(await p.locator('#screenMode').inputValue(),'SCREEN-VISIBLE-DIMMED-DECLARED');assert.equal(await p.locator('#screenMode').isDisabled(),true);await p.locator('#alarmReady').check();await p.locator('#batteryBefore').fill('87');await p.getByRole('button',{name:'Démarrer le diagnostic passif'}).click();await p.locator('#fieldMsg').filter({hasText:'Polar mesure reçue ; Wahoo mesure reçue'}).waitFor({timeout:15000});
 await p.getByRole('button',{name:'Arrêter le diagnostic à l’arrêt'}).click();await p.getByText('R29A5 · DIAGNOSTIC-PASSIF-ENREGISTRE · NON-ACTIVE',{exact:true}).waitFor({timeout:15000});
 const captured=await p.evaluate(async()=>{const {lastReports}=await import('/coach-route-forecast/session/passive-storage-multi-v1.mjs');return (await lastReports())[0]});assert.ok(captured.ble.heart.validPackets>0&&captured.ble.cadence.validPackets>0);assert.equal(captured.activationAuthorized,false);assert.equal(captured.rawDataRetained,false);assert.ok(!JSON.stringify(captured).includes('fixture-private'));assert.equal(captured.reason,'arret-volontaire');assert.equal(captured.pilot.status,'REVIEW');assert.ok(captured.pilot.reasons.includes('DUREE'));assert.equal(captured.processTerminationCount,null);assert.equal(captured.screenPhysicalStateVerified,false);await p.locator('#batteryAfter').fill('86');await p.locator('#noCharge').check();await p.getByRole('button',{name:'Copier / exporter le diagnostic local'}).click();await p.locator('#fieldReport').filter({hasText:'CCAI-passive-evidence-v2'}).waitFor({timeout:15000});const json=JSON.parse(await p.locator('#fieldReport').textContent());assert.equal(json.report.mode,'SCREEN-VISIBLE-DIMMED-DECLARED');assert.equal(json.report.noChargingConfirmed,true);assert.equal(json.comparison.status,'REVIEW');assert.equal(json.report.guided.soundConfirmedByUser,true);assert.equal(json.report.guided.hiddenDeadlineSoundGuaranteed,false);assert.equal(json.report.guided.externalTimerDeclared,true);assert.equal(json.report.guided.phase,1);assert.equal(json.report.extra.schema,'CCAI-R29A5-extra-evidence-v1');assert.equal(json.report.extra.rawDataRetained,false);assert.equal(json.report.extra.routeDeclared,false);assert.ok(json.report.extra.phoneStartUnixMs>0);assert.ok(json.report.extra.phoneEndUnixMs>=json.report.extra.phoneStartUnixMs);assert.ok(!('latitude' in json.report.extra));
 await p.getByRole('button',{name:'Recommencer cette condition (à l’arrêt)'}).waitFor();await p.waitForTimeout(1000);await p.getByRole('button',{name:'Recommencer cette condition (à l’arrêt)'}).click();await p.locator('#guideTitle').filter({hasText:'minuteur de secours'}).waitFor();assert.equal(await p.locator('#alarmReady').isChecked(),false);await p.locator('#alarmReady').check();await p.locator('#batteryBefore').fill('86');
 await p.getByRole('button',{name:'Démarrer le diagnostic passif'}).click();await p.locator('#fieldMsg').filter({hasText:'Polar mesure reçue ; Wahoo mesure reçue'}).waitFor({timeout:15000});
 // Synthetic clock shift only: demonstrates the threshold prompt, not successful three-hour observation.
 await p.evaluate(()=>{const real=Date.now.bind(Date);Date.now=()=>real()+91*60000});
 await p.locator('#guideTitle').filter({hasText:'fin de phase'}).waitFor({timeout:10000});await p.locator('#guideTimer').filter({hasText:'90 min atteintes'}).waitFor();
 await p.getByRole('button',{name:'Arrêter le diagnostic à l’arrêt'}).click();await p.getByText('R29A5 · DIAGNOSTIC-PASSIF-ENREGISTRE · NON-ACTIVE',{exact:true}).waitFor();await p.locator('#batteryAfter').fill('80');await p.locator('#noCharge').check();await p.getByRole('button',{name:'Copier / exporter le diagnostic local'}).click();await p.getByRole('button',{name:'Préparer l’autre condition d’écran (à l’arrêt)'}).waitFor();await p.waitForTimeout(1000);await p.getByRole('button',{name:'Préparer l’autre condition d’écran (à l’arrêt)'}).click();await p.locator('#guideTitle').filter({hasText:'Phase 2/2 — écran éteint : minuteur de secours'}).waitFor();assert.equal(await p.locator('#screenMode').inputValue(),'SCREEN-HIDDEN-DECLARED');assert.equal(await p.locator('#alarmReady').isChecked(),false);assert.equal(await p.getByRole('button',{name:'Confirmer le minuteur ci-dessus'}).isDisabled(),true);
 console.log('RESULT-UI R29A5 confirmed sound test, required external timer, short trial retry, synthetic 90-minute prompt, second phase fixed, no hidden-audio guarantee');

 await p.reload();await p.getByText('R29A5 · SESSION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});await p.getByRole('button',{name:'Simuler le parcours hors connexion'}).click();await p.getByText('R29A5 · SIMULATION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});await p.getByRole('button',{name:'Préparer le diagnostic terrain passif'}).click();await p.getByRole('button',{name:'Exporter le dernier diagnostic sauvegardé'}).waitFor({timeout:10000});
 const checked=await p.evaluate(async r=>{const {read}=await import('/coach-route-forecast/session/storage-r29-multi-v1.mjs');const x=await read(r.imported,r.cacheName);const {sha}=await import('/coach-route-forecast/session/package-r29-multi-v1.mjs');return await sha(await x.original.arrayBuffer())===r.originalDigest},records);assert.equal(checked,true);
 // Corrupted non-entry resource rejected by the full manifest check without fallback.
 await p.evaluate(async name=>{const c=await caches.open(name);await c.put('/coach-route-weather/legacy/gpx.mjs',new Response('corrupt'))},records.cacheName);
 // The controlled proof endpoint must reject corruption without a worker message or network fallback.
 await p.getByRole('button',{name:'Copier le résultat'}).waitFor();const proof=await p.evaluate(async()=>{const r=await fetch('./proof.json',{cache:'no-store',credentials:'omit'});return {status:r.status,body:await r.json(),local:r.headers.get('X-CycloCoach-Local')}});assert.equal(proof.status,503);assert.equal(proof.body.status,'REVIEW');assert.equal(proof.local,'R29A5');
 const unexpected=traffic.slice(count).filter(r=>!(r.blocked&&r.method==='GET'&&r.dest==='serviceworker'&&((r.path==='/'+scope+'sw.mjs'&&r.worker==='script')||([scope+'manifest.mjs',scope+'cache.mjs',oldScope+'manifest.mjs'].some(x=>r.path==='/'+x)&&!r.worker)||(r.path==='/'+oldScope+'sw.mjs'&&r.worker==='script'))));assert.deepEqual(unexpected,[]);assert.deepEqual(outside,[]);
 blocked=false;await ctx.setOffline(false);await p.goto(origin+'/'+prep);await p.evaluate(async()=>{const {install}=await import('/coach-route-forecast/session/v9/install-observed-v1.mjs');await install()});
 assert.equal(await p.evaluate(async()=>await(await(await caches.open('fixture-unrelated-session')).match('/unrelated')).text()),'untouched');assert.equal(await p.evaluate(async name=>await caches.has(name),records.oldCache),true);
 await p.goto(records.url+'#'+records.imported);await p.getByText('R29A5 · SESSION-PREPAREE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 // A deterministic registration refusal exposes a local diagnostic, including completed map stage.
 await p.goto(origin+'/'+prep);await p.getByRole('button',{name:'Comparer et préparer un parcours'}).click();await p.getByText(codes.compare,{exact:true}).waitFor({timeout:30000});
 await p.evaluate(()=>{ServiceWorkerContainer.prototype.register=async()=>{throw Error('fixture refusal')};Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('fixture clipboard refusal')}}})});
 await p.getByRole('button',{name:'Préparer ce parcours hors connexion'}).click();await p.getByText('R29A5 · REVIEW-CACHE-CONTROLE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.getByRole('button',{name:'Copier le diagnostic local'}).click();const log=JSON.parse(await p.locator('#diagnosticText').textContent());assert.ok(log.events.some(e=>e.code==='map-ok'));assert.ok(log.events.some(e=>e.code==='failure'&&e.stage==='CACHE'));assert.ok(!JSON.stringify(log).includes(origin));
 console.log('RESULT-UI R29A5 diagnostic export on forced registration refusal, no personal fields, strict and descriptive coverage displayed separately');
 console.log('RESULT-UI R29A5 actual buttons, disabled postMessage, previous scope preserved, controlled local proof endpoint, generated loop and unmodified original open GPX, verified route/map reload offline, corruption refusal, online repair, unrelated cache untouched');
 }catch(e){console.error('SESSION DEBUG',JSON.stringify(traffic.slice(-15)),p?await p.locator('body').innerText({timeout:2000}).catch(()=>'-'):'-');throw e}finally{await ctx.close();server.closeAllConnections();await new Promise(ok=>server.close(ok))}
}

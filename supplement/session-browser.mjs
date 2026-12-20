import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
import {collect,content} from '../coach-route-forecast/session/generate-manifest.mjs';
export async function exerciseSession(browser,root){
 let origin,manifest,blocked=false;const traffic=[];
 const scope='coach-route-forecast/session/',prep='coach-route-forecast/prepare.html';
 const localRead=async path=>{
  if(path==='coach-map-storage/storage.mjs')return Buffer.from(`
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}],[3,{lat:48.03,lon:2.03}],[4,{lat:48,lon:2.03}]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
export const mapStore={readGraph:async()=>({status:'VERIFIED',view:{knownArchive:true,directedEdges:4},graph})};
`);
  if(path==='coach-route-forecast/worker-session-v1.mjs')return Buffer.from(`
import {run} from './view-session-v1.mjs';
import {mapStore} from '../coach-map-storage/storage.mjs';
import {propose,sportFixture} from '../coach-training-terrain/view.mjs';
const date='2026-12-20',refs=propose({asOf:date,basis:'REFERENCE-HISTORIQUE',caution:'AUCUNE-ALERTE-DECLAREE',speedKmh:null,target:null,observedMinutes:null,trainingPrescribed:false,activationAuthorized:false},{asOf:date,from:'2026-11-08',roadCount:0,covered:0,days:[],activationAuthorized:false});
self.onmessage=async({data})=>{const map=await mapStore.readGraph();const v=run(map.graph,data.items,refs);self.postMessage({...v,status:'OK',refs,reference:{schema:'R27G-speed-reference-v1',activationAuthorized:false,speed:null,days:0,referenceDate:null},fixture:data.type==='read'?sportFixture():null,mode:data.type})};
`);
  const b=await readFile(resolve(root,path));if(path===scope+'ui.mjs'||path==='coach-route-forecast/ui-session-v2.mjs')return Buffer.from(b.toString().replace("location.origin==='https://cyclocoach-ai-sancho.github.io'","location.origin==="+JSON.stringify(origin)));return b;
 };
 const server=createServer(async(req,res)=>{traffic.push({path:req.url,blocked,method:req.method,dest:req.headers['sec-fetch-dest'],worker:req.headers['service-worker']});if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1);if(u.search||relative(root,resolve(root,path)).startsWith('..'))throw Error();
   const bytes=path===scope+'manifest.mjs'?Buffer.from(manifest):await localRead(path);
   res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;manifest=content(await collect(localRead));
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});let p;try{
 const outside=[];ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});
 p=await ctx.newPage();p.on('pageerror',e=>console.error('SESSION PAGE ERROR',e.message));
 await p.goto(origin+'/'+prep);
 const codes={ready:'R27W-A · SESSION-PREPAREE-OK · NON-ACTIVE',compare:'R27W-A2 · METEO-PARCOURS-OK · NON-ACTIVE',gpx:'R27W-A2 · GPX-METEO-PARCOURS-OK · NON-ACTIVE'};
 const input=await p.evaluate(async()=>{
  const base='/coach-route-forecast/session/',{cacheName}=await import(base+'install.mjs'),{makePackage,sha}=await import(base+'package.mjs'),{save}=await import(base+'storage.mjs'),{KNOWN_ARCHIVE}=await import('/coach-map-review/view.mjs');
  const gp=Array.from({length:41},(_,i)=>({lat:48+.03*i/40,lon:2,ele:null}));
  const xml='<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'+gp.map(x=>'<trkpt lat="'+x.lat+'" lon="'+x.lon+'"/>').join('')+'</trkseg></trk></gpx>';
  const bytes=new TextEncoder().encode(xml),blob=new Blob([bytes],{type:'application/gpx+xml'}),originalDigest=await sha(bytes);
  const a=await makePackage({source:'imported',item:{type:'trace',segments:[gp]},original:blob,traceIndex:0,originalDigest,mapDigest:KNOWN_ARCHIVE,cacheRevision:cacheName});
  let badOriginal=false;try{await makePackage({source:'imported',item:{type:'trace',segments:[gp]},original:blob,traceIndex:0,originalDigest:'a'.repeat(64),mapDigest:KNOWN_ARCHIVE,cacheRevision:cacheName})}catch{badOriginal=true}
  let noConsent=false;try{await save(a,cacheName)}catch{noConsent=true}
  const unrelated=await caches.open('fixture-unrelated-session');await unrelated.put('/unrelated',new Response('untouched'));
  return {xml,cacheName,originalDigest,badOriginal,noConsent};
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
 await p.reload();await p.getByText('R27W-A · SESSION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.goto(records.url+'#'+records.imported);await p.reload();await p.getByText('R27W-A · SESSION-HORS-LIGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#summary').textContent()).includes('itinéraire ouvert'));
 const checked=await p.evaluate(async r=>{const {read}=await import('/coach-route-forecast/session/storage.mjs');const x=await read(r.imported,r.cacheName);const {sha}=await import('/coach-route-forecast/session/package.mjs');return await sha(await x.original.arrayBuffer())===r.originalDigest},records);assert.equal(checked,true);
 // Corrupted non-entry resource rejected by the full manifest check without fallback.
 await p.evaluate(async name=>{const c=await caches.open(name);await c.put('/coach-route-weather/legacy/gpx.mjs',new Response('corrupt'))},records.cacheName);
 // Corrupted import may prevent UI boot, so verify failure by SW message from the current page before reload.
 await p.getByRole('button',{name:'Copier le résultat'}).waitFor();const proof=await p.evaluate(async()=>await new Promise(ok=>{const ch=new MessageChannel();ch.port1.onmessage=({data})=>ok(data.status);navigator.serviceWorker.controller.postMessage({type:'verify-r27w'},[ch.port2])}));assert.equal(proof,'REVIEW');
 const unexpected=traffic.slice(count).filter(r=>!(r.blocked&&r.method==='GET'&&r.dest==='serviceworker'&&((r.path==='/'+scope+'sw.mjs'&&r.worker==='script')||(r.path==='/'+scope+'manifest.mjs'&&!r.worker))));assert.deepEqual(unexpected,[]);assert.deepEqual(outside,[]);
 blocked=false;await ctx.setOffline(false);await p.goto(origin+'/'+prep);await p.evaluate(async()=>{const {install}=await import('/coach-route-forecast/session/install.mjs');await install()});
 assert.equal(await p.evaluate(async()=>await(await(await caches.open('fixture-unrelated-session')).match('/unrelated')).text()),'untouched');
 await p.goto(records.url+'#'+records.imported);await p.getByText('R27W-A · SESSION-PREPAREE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 console.log('RESULT-UI R27W-A2 actual prepare HTML, buttons and scoped service worker, generated loop and unmodified original open GPX, verified route/map reload offline, corruption refusal, online repair, unrelated cache untouched');
 }catch(e){console.error('SESSION DEBUG',JSON.stringify(traffic.slice(-15)),p?await p.locator('body').innerText({timeout:2000}).catch(()=>'-'):'-');throw e}finally{await ctx.close();server.closeAllConnections();await new Promise(ok=>server.close(ok))}
}

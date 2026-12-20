import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
// Real service worker, offline check, full synthetic static Android-ready bench.
export async function exerciseLongStatic(browser,root){
 let origin,blocked=false;const outside=[],server=createServer(async(req,res)=>{
  if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1),absolute=resolve(root,path);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});
 try{
  const p=await ctx.newPage(),path=origin+'/coach-route-forecast/long-distance/banc-r28w/index.html',wait=code=>p.getByText('R28W · '+code+' · NON-ACTIVE',{exact:true}).waitFor({timeout:180000});
  await p.goto(path);await p.getByRole('button',{name:'Préparer les ressources hors connexion'}).click();await wait('RESSOURCES-OK');
  await p.getByRole('button',{name:'Lancer le contrôle hors connexion'}).click();await wait('REVIEW-BENCH');
  assert.equal(await p.evaluate(()=>localStorage.getItem('CCAI-R28W-fixture-registry-v1')),null);
  blocked=true;await ctx.setOffline(true);await p.reload();await wait('RESSOURCES-OK');
  await p.locator('#stress').check();await p.getByRole('button',{name:'Lancer le contrôle hors connexion'}).click();await wait('LONGUE-DISTANCE-OK');
  const raw=await p.locator('#reportText').inputValue(),r=JSON.parse(raw.slice(raw.indexOf('\n')+1));assert.equal(r.synthetic,true);assert.equal(r.offline,true);assert.equal(r.results.length,2);
  assert.ok(r.results[0].distanceKm>=149&&r.results[0].distanceKm<=151);assert.ok(r.results[1].distanceKm>1000);
  assert.ok(r.results.every(x=>x.exactRestore&&x.fixtureDatabasesRemoved));assert.equal(r.stress.bytes,264*1024**2);assert.equal(r.stress.temporaryRemoved,true);
  assert.ok(await p.evaluate(async()=>{const reg=JSON.parse(localStorage.getItem('CCAI-R28W-fixture-registry-v1'));const dbs=await indexedDB.databases();return !reg.length&&!dbs.some(d=>d.name?.startsWith('cyclocoach-long-journeys-v1-fixture-r28w-'))&&document.documentElement.scrollWidth<=innerWidth&&!navigator.onLine}));
  assert.equal(outside.length,0);console.log('RESULT-UI R28W actual offline static bench, synthetic 150 and 1020 km, encrypted disk restore, optional 264 MiB spool, fixture cleanup, no external traffic');
 }finally{await ctx.close();await new Promise(r=>server.close(r))}
}

import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fixtureBundle} from '../coach-map-review/legacy/banc-r19g-import-catalogue/fixtures.mjs';
import {PROFILE} from '../coach-route-choice/legacy/policy.mjs';
export async function exerciseLongUI(browser,root){
 let origin,blocked=false;const external=[];const server=createServer(async(req,res)=>{
  if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1),absolute=resolve(root,path);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))external.push(r.url())});
 try{
  const p=await ctx.newPage(),path=origin+'/coach-route-forecast/long-distance/banc-r28p/index.html',wait=code=>p.getByText('R28P · '+code+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000});
  const pts=Array.from({length:11},(_,i)=>({lat:49,lon:.001+i*.001})),xml='<gpx><trk><trkseg>'+pts.map(x=>'<trkpt lat="'+x.lat+'" lon="'+x.lon+'"/>').join('')+'</trkseg></trk><rte><rtept lat="48" lon="0"/><rtept lat="48.001" lon="0"/></rte></gpx>';
  const body={schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'fixture-long-ui',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'Fictitious synthetic map',bbox:[48.9,-.05,49.1,.1],elements:[...pts.map((p,i)=>({type:'node',id:i+1,...p,tags:{}})),{type:'way',id:100,nodes:pts.map((_,i)=>i+1),tags:{highway:'residential',surface:'asphalt',oneway:'yes'}}],elevations:[]},zip=Buffer.from(await fixtureBundle([body])),sha=createHash('sha256').update(zip).digest('hex');
  await p.goto(path);await p.getByRole('button',{name:'Préparer les ressources hors connexion'}).click();await wait('CACHE-OK');
  await p.locator('#gpxFile').setInputFiles({name:'fixture.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(xml)});await p.getByRole('button',{name:'Examiner le GPX'}).click();await wait('GPX-INVENTAIRE-OK');assert.ok((await p.locator('#info').textContent()).includes('1 tracé(s), 1 itinéraire(s)'));
  await p.getByRole('button',{name:'Importer le tracé sélectionné'}).click();await wait('GPX-OK');await p.locator('#mapFile').setInputFiles({name:'fixture.zip',mimeType:'application/zip',buffer:zip});await p.locator('#mapSha').fill(sha);await p.getByRole('button',{name:'Vérifier et installer le lot'}).click();await wait('CARTE-OK');
  await p.getByRole('button',{name:'Contrôler les zones du parcours'}).click();await wait('ZONES-OK');await p.getByRole('button',{name:'Préparer la session passive'}).click();await wait('SESSION-PREPAREE-OK');
  assert.ok(await p.getByRole('button',{name:'Démarrer le diagnostic GPS passif'}).isEnabled());assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  blocked=true;await ctx.setOffline(true);await p.reload();await wait('CARTE-OK');await p.getByRole('button',{name:'Contrôler les zones du parcours'}).click();await wait('ZONES-OK');await p.getByRole('button',{name:'Préparer la session passive'}).click();await wait('SESSION-PREPAREE-OK');
  assert.equal(external.length,0);assert.ok(await p.evaluate(()=>!navigator.onLine&&!!navigator.serviceWorker.controller));console.log('RESULT-UI R28P actual independent service worker, GPX inventory/import, external SHA ZIP, coverage, passive session offline reload; no external traffic');
 }finally{await ctx.close();await new Promise(r=>server.close(r))}
}

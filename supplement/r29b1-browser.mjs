import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
// Real offline UI, three downloaded files with arbitrary names and reverse order.
export async function exerciseVerifiedVolumeUI(browser,root){
 let origin,blocked=false;const outside=[],dir=await mkdtemp(resolve(tmpdir(),'ccai-volume-ui-'));
 const server=createServer(async(req,res)=>{
  if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1),absolute=resolve(root,path);if(u.search||relative(root,absolute).startsWith('..'))throw Error();
   const bytes=path==='seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(absolute);res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;
 const context=async()=>{const c=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',acceptDownloads:true});c.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});return c};
 const path=origin+'/coach-route-forecast/long-distance/banc-r29b1/index.html',wait=(p,s)=>p.getByText('R29B1 · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000}),go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click(),pass='synthetic only long password';
 let src,dst;
 try{
  src=await context();const p=await src.newPage();await p.goto(origin+'/seed.html');
  const expected=await p.evaluate(async()=>{
   const base='/coach-route-forecast/long-distance/',{journeyStore}=await import(base+'storage-v1.mjs'),{importJourney}=await import(base+'import-v1.mjs'),s=journeyStore(),comment='<!--'+'x'.repeat(90000)+'-->';
   const original=new Blob(['<gpx>',...Array.from({length:100},()=>comment),'<trk><trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg><trkseg><trkpt lat="49.002" lon="0"/></trkseg></trk></gpx>']);
   const {meta}=await importJourney(s,original,{selection:'track-0',explicit:true});await s.saveProgress(meta.id,1,2,{explicit:true,expectedRevision:0});
   localStorage.setItem('CCAI-R28P-current-v1',JSON.stringify({schema:'CCAI-R28P-current-v1',id:meta.id,mapRevision:null}));return {id:meta.id,bytes:meta.originalBytes,digest:meta.originalDigest};
  });
  assert.ok(expected.bytes>8*1024**2);
  await p.goto(path);await go(p,'Préparer les ressources hors connexion');await wait(p,'CACHE-OK');blocked=true;await src.setOffline(true);await p.reload();await wait(p,'CACHE-OK');
  await p.locator('#mode').selectOption('volumeExport');await go(p,'Continuer');await wait(p,'VOLUMES-EXPORT-PRET');
  await p.locator('#password').fill(pass);await p.locator('#confirm').fill(pass);await go(p,'Préparer le premier volume');await wait(p,'VOLUME-PRET');assert.match(await p.locator('#info').textContent(),/déchiffré et comparé/);assert.equal(await p.locator('#password').inputValue(),'');assert.equal(await p.locator('#confirm').inputValue(),'');
  const files=[];
  for(let i=0;i<3;i++){
   const dl=p.waitForEvent('download');await go(p,i===2?'Télécharger la clôture':'Télécharger ce volume');const file=resolve(dir,['zeta.bin','unrelated.txt','alpha.ccav'][i]);await (await dl).saveAs(file);files.push(file);
   await wait(p,i===2?'CLOTURE-DEMANDEE':'VOLUME-DEMANDE');if(i!==2){await go(p,'Préparer le volume suivant');await wait(p,i===1?'CLOTURE-PRETE':'VOLUME-PRET');assert.match(await p.locator('#info').textContent(),/déchiffré|déchiffrée/)}
  }
  await src.close();src=null;blocked=false;dst=await context();const q=await dst.newPage();await q.goto(path);await go(q,'Préparer les ressources hors connexion');await wait(q,'CACHE-OK');blocked=true;await dst.setOffline(true);await q.reload();await wait(q,'CACHE-OK');
  await q.locator('#mode').selectOption('volumeRestore');await go(q,'Continuer');await wait(q,'VOLUMES-RESTAURATION-PRETE');
  await q.locator('#volumes').setInputFiles([files[1],files[0]]);await q.locator('#password').fill(pass);await go(q,'Vérifier et restaurer les volumes');await wait(q,'REVIEW-VOLUME-RESTAURATION');
  assert.equal(await q.locator('#password').inputValue(),'');assert.equal(await q.evaluate(()=>localStorage.getItem('CCAI-R28P-current-v1')),null);
  await q.locator('#volumes').setInputFiles([files[2],files[0],files[1]]);await q.locator('#password').fill(pass);await go(q,'Réessayer');await wait(q,'VOLUMES-RESTAURATION-OK');
  assert.equal(await q.evaluate(()=>localStorage.getItem('CCAI-R28P-current-v1')),null);await go(q,'Sélectionner le parcours restauré dans R28P');await wait(q,'SELECTION-OK');
  await q.reload();await wait(q,'CACHE-OK');
  assert.ok(await q.evaluate(async expected=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),s=journeyStore(),m=await s.meta(expected.id),p=JSON.parse(localStorage.getItem('CCAI-R28P-current-v1')),root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let n=0;for await(const _ of dir.entries())n++;return m.originalDigest===expected.digest&&(await s.original(expected.id)).size===expected.bytes&&(await s.readProgress(expected.id)).token.ordinal===2&&p.id===expected.id&&p.mapRevision===null&&n===0&&!navigator.onLine&&!!navigator.serviceWorker.controller&&document.documentElement.scrollWidth<=innerWidth},expected));
  assert.equal(outside.length,0);console.log('RESULT-UI R29B1 actual offline two data volumes + closure, renamed/reordered selection, missing closure rejected, disk restoration, original and checkpoint reloaded, no external traffic');
 }finally{await src?.close();await dst?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
}

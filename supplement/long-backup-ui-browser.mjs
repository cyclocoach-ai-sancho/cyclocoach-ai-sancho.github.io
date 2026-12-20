import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
// Actual R28S page, actual download and file input, separate Chromium profiles.
// Synthetic GPX only; both export and restoration are performed offline.
export async function exerciseLongBackupUI(browser,root){
 let origin,blocked=false;const outside=[],dir=await mkdtemp(resolve(tmpdir(),'ccai-backup-ui-')),file=resolve(dir,'voyage.ccal');
 const server=createServer(async(req,res)=>{
  if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1),absolute=resolve(root,path);if(u.search||relative(root,absolute).startsWith('..'))throw Error();
   const bytes=path==='seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(absolute);res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;
 const context=async()=>{const c=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',acceptDownloads:true});c.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});return c};
 const path=origin+'/coach-route-forecast/long-distance/banc-r28s/index.html',wait=(p,s)=>p.getByText('R28S · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000}),go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click(),pass='synthetic only long password';
 let src,dst;
 try{
  src=await context();const p=await src.newPage();await p.goto(origin+'/seed.html');
  const expected=await p.evaluate(async()=>{
   const base='/coach-route-forecast/long-distance/',{journeyStore}=await import(base+'storage-v1.mjs'),{importJourney}=await import(base+'import-v1.mjs'),s=journeyStore(),xml='<gpx><trk><trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg><trkseg><trkpt lat="49.002" lon="0"/><trkpt lat="49.003" lon="0"/></trkseg></trk></gpx>';
   const {meta}=await importJourney(s,new Blob([xml]),{selection:'track-0',explicit:true});await s.saveProgress(meta.id,1,2,{explicit:true,expectedRevision:0});
   localStorage.setItem('CCAI-R28P-current-v1',JSON.stringify({schema:'CCAI-R28P-current-v1',id:meta.id,mapRevision:null}));return {id:meta.id,xml};
  });
  await p.goto(path);await go(p,'Préparer les ressources hors connexion');await wait(p,'CACHE-OK');blocked=true;await src.setOffline(true);await p.reload();await wait(p,'CACHE-OK');
  await go(p,'Continuer');await wait(p,'EXPORT-PRET');
  await p.locator('#password').fill(pass);await p.locator('#confirm').fill('bad confirmation');await go(p,'Créer la sauvegarde chiffrée');await wait(p,'REVIEW-EXPORT');
  assert.equal(await p.locator('#password').inputValue(),'');await p.locator('#password').fill(pass);await p.locator('#confirm').fill(pass);await go(p,'Réessayer');await wait(p,'EXPORT-PREPARE');
  const dl=p.waitForEvent('download');await go(p,'Télécharger la sauvegarde chiffrée');await (await dl).saveAs(file);await wait(p,'TELECHARGEMENT-DEMANDE');
  assert.ok((await readFile(file)).length>0);await src.close();src=null;blocked=false;
  dst=await context();const q=await dst.newPage();await q.goto(path);await go(q,'Préparer les ressources hors connexion');await wait(q,'CACHE-OK');
  blocked=true;await dst.setOffline(true);await q.reload();await wait(q,'CACHE-OK');
  await q.locator('#mode').selectOption('restore');await go(q,'Continuer');await wait(q,'RESTAURATION-PRETE');await q.locator('#backupFile').setInputFiles(file);
  await q.locator('#password').fill('wrong synthetic password');await go(q,'Vérifier et restaurer');await wait(q,'REVIEW-RESTAURATION');
  assert.equal(await q.locator('#password').inputValue(),'');await q.locator('#password').fill(pass);await go(q,'Réessayer');await wait(q,'RESTAURATION-OK');
  assert.equal(await q.evaluate(()=>localStorage.getItem('CCAI-R28P-current-v1')),null);
  await q.evaluate(async()=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs');await journeyStore().begin(new Blob(['<gpx><rte><rtept lat="48" lon="0"/></rte></gpx>']),{selection:'route-0',explicit:true})});
  // Reload before selecting: the catalogue must recover a completed restore and exclude partial copies.
  await q.reload();await wait(q,'CACHE-OK');await q.locator('#mode').selectOption('catalogue');await go(q,'Continuer');await wait(q,'CATALOGUE-OK');assert.equal(await q.locator('#journeyChoice').inputValue(),expected.id);assert.equal(await q.locator('#journeyChoice option').count(),1);
  await go(q,'Continuer avec ce choix');await wait(q,'SELECTION-OK');
  assert.ok(await q.getByRole('link',{name:'Ouvrir la préparation de parcours R28P'}).isVisible());
  assert.ok(await q.evaluate(async expected=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),s=journeyStore(),p=JSON.parse(localStorage.getItem('CCAI-R28P-current-v1'));return p.id===expected.id&&p.mapRevision===null&&await (await s.original(expected.id)).text()===expected.xml&&(await s.readProgress(expected.id)).token.ordinal===2&&!navigator.onLine&&!!navigator.serviceWorker.controller&&document.documentElement.scrollWidth<=innerWidth},expected));
  assert.equal(outside.length,0);console.log('RESULT-UI R28S offline encrypted export/download and restore via actual UI, wrong passwords rejected, explicit selection after reload, exact original and checkpoint, no external traffic');
 }finally{await src?.close();await dst?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
}

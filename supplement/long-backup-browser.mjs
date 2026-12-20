import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
// Real encrypted file crosses two separate Chromium profiles. Synthetic GPX only.
export async function exerciseLongBackup(browser,root){
 let origin;const external=[],dir=await mkdtemp(resolve(tmpdir(),'ccai-backup-')),file=resolve(dir,'voyage.ccal');
 const server=createServer(async(req,res)=>{
  try{const u=new URL(req.url,origin),path=u.pathname.slice(1),absolute=resolve(root,path);
   if(u.search||relative(root,absolute).startsWith('..'))throw Error();
   const bytes=path==='seed.html'?'<html><title>Backup test</title><input id="file" type="file"></html>':await readFile(absolute);
   res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;
 const context=async()=>{const c=await browser.newContext({acceptDownloads:true});await c.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();external.push(r.request().url());return r.abort()});return c};
 let src,dst;
 try{
  src=await context();const p=await src.newPage();await p.goto(origin+'/seed.html');
  const expected=await p.evaluate(async()=>{
   const base='/coach-route-forecast/long-distance/',{journeyStore}=await import(base+'storage-v1.mjs'),{importJourney}=await import(base+'import-v1.mjs'),{exportJourneyBackup}=await import(base+'backup-v1.mjs');
   const xml='<?xml version="1.0"?><gpx><trk><name>Test é</name><trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg><trkseg><trkpt lat="49.002" lon="0"/><trkpt lat="49.003" lon="0"/></trkseg></trk></gpx>',s=journeyStore(),{meta}=await importJourney(s,new Blob([xml]),{selection:'track-0',explicit:true});
   const saved=await s.saveProgress(meta.id,1,2,{explicit:true,expectedRevision:0});
   const pass='synthetic only long password',backup=await exportJourneyBackup(s,meta.id,pass,{explicit:true});
   const a=document.createElement('a');a.id='export';a.href=URL.createObjectURL(backup);a.download='voyage.ccal';a.textContent='Export';document.body.append(a);
   return {id:meta.id,xml,tail:meta.tailDigest,saved};
  });
  const dl=p.waitForEvent('download');await p.locator('#export').click();await (await dl).saveAs(file);assert.ok((await readFile(file)).length>0);await src.close();src=null;
  dst=await context();const q=await dst.newPage();await q.goto(origin+'/seed.html');await q.locator('#file').setInputFiles(file);
  const proof=await q.evaluate(async expected=>{
   const base='/coach-route-forecast/long-distance/',{journeyStore}=await import(base+'storage-v1.mjs'),{restoreJourneyBackup}=await import(base+'backup-v1.mjs');
   const s=journeyStore(),file=document.querySelector('#file').files[0],pass='synthetic only long password',check=(v,m)=>{if(!v)throw Error(m)},reject=async(fn,pattern)=>{try{await fn()}catch(e){check(pattern.test(e.message),'unexpected '+e.message);return}throw Error('accepted bad backup')};
   check(await s.meta(expected.id)===null,'not isolated');
   await reject(()=>restoreJourneyBackup(s,file,pass),/CONSENTEMENT/);
   await reject(()=>restoreJourneyBackup(s,file,'wrong synthetic password',{explicit:true}),/AUTH/);
   const tampered=new Uint8Array(await file.arrayBuffer());tampered[tampered.length-1]^=1;
   await reject(()=>restoreJourneyBackup(s,new Blob([tampered]),pass,{explicit:true}),/AUTH/);
   await reject(()=>restoreJourneyBackup(s,file.slice(0,-1),pass,{explicit:true}),/FORMAT|SIZE/);
   check(await s.meta(expected.id)===null,'bad import wrote data');
   const result=await restoreJourneyBackup(s,file,pass,{explicit:true});
   check(result.meta.tailDigest===expected.tail&&result.proof.sourceDecodingProven&&result.meta.stageCount===2,'source');
   check(await (await s.original(expected.id)).text()===expected.xml,'original bytes');
   check(result.progress.revision===expected.saved.revision&&result.progress.token.ordinal===2&&result.positionRequiresReconfirmation&&result.mapsRequirePreparation&&!result.navigationAuthorized&&!result.activationAuthorized,'progress');
   await reject(()=>restoreJourneyBackup(s,file,pass,{explicit:true}),/SAUVEGARDE-EXISTANTE/);
   check((await s.readProgress(expected.id)).token.ordinal===2,'overwrite');
   return result.meta.id;
  },expected);
  assert.equal(proof,expected.id);await q.reload();
  assert.ok(await q.evaluate(async id=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs');const s=journeyStore();return (await s.meta(id)).status==='stored'&&(await s.readProgress(id)).token.ordinal===2},expected.id));
  assert.equal(external.length,0);console.log('RESULT-BACKUP R28Q encrypted download, separate browser profile, exact GPX and progress, wrong password/tamper/truncation/duplicate rejected, reload; no external traffic');
 }finally{await src?.close();await dst?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
}

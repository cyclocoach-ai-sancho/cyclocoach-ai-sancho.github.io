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
   const bytes=path==='seed.html'?'<html><title>Backup test</title><input id="file" type="file"><input id="volumes" type="file" multiple></html>':await readFile(absolute);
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
  const large=await p.evaluate(async()=>{
   const base='/coach-route-forecast/long-distance/',{journeyStore}=await import(base+'storage-v1.mjs'),{importJourney}=await import(base+'import-v1.mjs'),{exportJourneyVolumes}=await import(base+'journey-backup-volumes-v1.mjs');
   const xml='<gpx><metadata><desc>'+'x'.repeat(70000)+'</desc></metadata><trk><trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg><trkseg><trkpt lat="49.002" lon="0"/></trkseg></trk></gpx>',s=journeyStore(),{meta}=await importJourney(s,new Blob([xml]),{selection:'track-0',explicit:true});await s.saveProgress(meta.id,1,2,{explicit:true,expectedRevision:0});
   let n=0;for await(const v of exportJourneyVolumes(s,meta.id,'synthetic only long password',{explicit:true,volumeBytes:65536})){const a=document.createElement('a');a.id='volume-'+n;a.href=URL.createObjectURL(v.file);a.download=v.name;a.textContent='Export volume '+n;document.body.append(a);n++}
   return {id:meta.id,xml,count:n}
  });
  assert.equal(large.count,3);const volumePaths=[];
  for(let i=0;i<large.count;i++){const dl=p.waitForEvent('download');await p.locator('#volume-'+i).click();const name=resolve(dir,'volume-'+i+'.ccav');await (await dl).saveAs(name);volumePaths.push(name)}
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
  // R28R: interrupted write after the original, after one stage, and after the
  // final stage (before checkpoint transaction). Reopen the same real database.
  await q.locator('#file').setInputFiles(file);
  const prefixes=await q.evaluate(async expected=>{
   const base='/coach-route-forecast/long-distance/',{resumableJourneyStore}=await import(base+'storage-resume-v1.mjs'),{restoreJourneyBackup}=await import(base+'backup-v1.mjs');
   const f=document.querySelector('#file').files[0],pass='synthetic only long password',out=[];
   const check=(v,m)=>{if(!v)throw Error(m)};
   for(const count of [0,1,2]){
    const s=resumableJourneyStore({dbName:'cyclocoach-long-journeys-v1-fixture-cut-'+count}),ctl=new AbortController(),wrapped={...s,restoreSnapshot:async(stream,opts)=>{
     async function* cut(){let n=0;for await(const r of stream){yield r;if(r.kind==='stage')n++;if(n===count){ctl.abort();throw Error('INTERRUPTION-FICTIVE')}}}
     return s.restoreSnapshot(cut(),opts)
    }};
    let rejected=false;try{await restoreJourneyBackup(wrapped,f,pass,{explicit:true,signal:ctl.signal})}catch(e){rejected=/INTERRUPTION|INTERROMPU/.test(e.message)}
    const m=await s.meta(expected.id);check(rejected&&m.status==='building'&&m.stageCount===count&&await s.readProgress(expected.id)===null,'partial '+count);
    out.push(m);
   }
   return out;
  },expected);
  await q.reload();await q.locator('#file').setInputFiles(file);
  assert.ok(await q.evaluate(async({expected,prefixes})=>{
   const base='/coach-route-forecast/long-distance/',{resumableJourneyStore}=await import(base+'storage-resume-v1.mjs'),{restoreJourneyBackup}=await import(base+'backup-v1.mjs'),{partition}=await import(base+'stages-v1.mjs');
   const f=document.querySelector('#file').files[0],pass='synthetic only long password',check=(v,m)=>{if(!v)throw Error(m)},reject=async(fn,pattern)=>{try{await fn()}catch(e){check(pattern.test(e.message),'unexpected '+e.message);return}throw Error('accepted bad backup')};
   for(const count of [0,1,2]){
    const s=resumableJourneyStore({dbName:'cyclocoach-long-journeys-v1-fixture-cut-'+count});
    check(JSON.stringify(await s.meta(expected.id))===JSON.stringify(prefixes[count]),'prefix persisted');
    await reject(()=>restoreJourneyBackup(s,f,pass,{explicit:true}),/SAUVEGARDE-EXISTANTE/);
    await reject(()=>restoreJourneyBackup(s,f,'wrong synthetic password',{explicit:true,resumeIncomplete:true}),/AUTH/);
    check(JSON.stringify(await s.meta(expected.id))===JSON.stringify(prefixes[count]),'failed attempt modified prefix');
    const r=await restoreJourneyBackup(s,f,pass,{explicit:true,resumeIncomplete:true});
    check(r.meta.status==='stored'&&r.meta.tailDigest===expected.tail&&r.progress.token.ordinal===2&&r.progress.revision===expected.saved.revision&&!r.activationAuthorized,'resume');
    await reject(()=>restoreJourneyBackup(s,f,pass,{explicit:true,resumeIncomplete:true}),/SAUVEGARDE-EXISTANTE/);
   }
   // Fabricate a well-formed but different derived stage in an interrupted import.
   // The authenticated backup must refuse it without appending or deleting anything.
   const s=resumableJourneyStore({dbName:'cyclocoach-long-journeys-v1-fixture-conflict'}),started=await s.begin(new Blob([expected.xml]),{selection:'track-0',explicit:true});
   const pts=[{lat:48,lon:0,ele:null,segmentStart:true},{lat:48.001,lon:0,ele:null,segmentStart:false}];
   for await(const stage of partition(pts,{originalDigest:started.meta.originalDigest}))await s.append(expected.id,stage,{explicit:true});
   const before=await s.meta(expected.id);
   await reject(()=>restoreJourneyBackup(s,f,pass,{explicit:true,resumeIncomplete:true}),/PREFIXE-DIVERGENT/);
   check(JSON.stringify(before)===JSON.stringify(await s.meta(expected.id))&&await s.readProgress(expected.id)===null,'conflict overwritten');
   return true;
  },{expected,prefixes}));
  console.log('RESULT-RESUME R28R interruption at 0/1/2 stages, reload, explicit exact resume, divergent prefix and duplicate refused, checkpoint atomic');
  await q.locator('#volumes').setInputFiles(volumePaths);
  assert.ok(await q.evaluate(async large=>{
   const base='/coach-route-forecast/long-distance/',{resumableJourneyStore}=await import(base+'storage-resume-v1.mjs'),{restoreJourneyVolumes}=await import(base+'journey-backup-volumes-v1.mjs'),s=resumableJourneyStore({dbName:'cyclocoach-long-journeys-v1-fixture-volumes'}),f=[...document.querySelector('#volumes').files],pass='synthetic only long password';
   const check=(v,m)=>{if(!v)throw Error(m)},reject=async(fn,pattern)=>{try{await fn()}catch(e){check(pattern.test(e.message),'unexpected '+e.message);return}throw Error('accepted bad volumes')};
   check(await s.meta(large.id)===null,'isolated');
   await reject(()=>restoreJourneyVolumes(s,f.slice(0,-1),pass,{explicit:true}),/VOLUME-INCOMPLET/);
   await reject(()=>restoreJourneyVolumes(s,[f[1],f[0],f[2]],pass,{explicit:true}),/VOLUME-CHAINE/);
   check(await s.meta(large.id)===null,'incomplete wrote journey');
   const r=await restoreJourneyVolumes(s,f,pass,{explicit:true});
   check(r.meta.status==='stored'&&r.progress.token.ordinal===2&&r.positionRequiresReconfirmation&&!r.activationAuthorized&&await (await s.original(large.id)).text()===large.xml,'volume restore');
   await reject(()=>restoreJourneyVolumes(s,f,pass,{explicit:true,resumeIncomplete:true}),/SAUVEGARDE-EXISTANTE/);
   return true
  },large));
  // R28U: actual browser-private disk spool. First exercise a working set above
  // 256 MiB, then restore the genuine encrypted volumes and verify after deletion.
  const disk=await q.evaluate(async large=>{
   let phase='init';try{
   const base='/coach-route-forecast/long-distance/',{withVolumeSpool,cleanupVolumeSpool}=await import(base+'volume-spool-v1.mjs'),{restoreJourneyVolumesDisk}=await import(base+'journey-backup-volumes-v1.mjs'),{resumableJourneyStore}=await import(base+'storage-resume-v1.mjs');
   phase='open';const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1',{create:true});
   const stale='stage-'+'c'.repeat(32)+'.tmp',keep='unrelated.txt';await dir.getFileHandle(stale,{create:true});await dir.getFileHandle(keep,{create:true});
   const check=(v,m)=>{if(!v)throw Error(m)},reject=async(fn,pattern)=>{try{await fn()}catch(e){check(pattern.test(e.message),'unexpected '+e.message);return}throw Error('accepted bad spool')};
   phase='lock';await navigator.locks.request('cyclocoach-long-volume-spool-v1',async()=>{await reject(()=>cleanupVolumeSpool({explicit:true}),/OCCUPE/)});
   check((await dir.getFileHandle(stale)).kind==='file','concurrent cleanup');
   phase='large-spool';const chunk=32*1024**2,total=264*1024**2,result=await withVolumeSpool(async spool=>{
    for(let i=0,offset=0;offset<total;i++){const size=Math.min(chunk,total-offset),bytes=new Uint8Array(size).fill(i+1);await spool.append(new Blob([bytes]),{index:i,totalBytes:total});offset+=size}
    const file=await spool.finish(total);check(file.size===total,'large file size');
    for(let i=0,offset=0;offset<total;i++,offset+=chunk){const b=new Uint8Array(await file.slice(offset,offset+1).arrayBuffer());check(b[0]===i+1,'large file boundary')}
    return true
   },{explicit:true});
   check(result.result&&result.bytes===total&&result.temporaryRemoved&&result.abandonedRemoved===1,'large spool');
   const noTemp=async()=>{let names=[];for await(const [n] of dir.entries())names.push(n);check(names.length===1&&names[0]===keep,'temporary residue')};await noTemp();
   const s=resumableJourneyStore({dbName:'cyclocoach-long-journeys-v1-fixture-volumes-disk'}),f=[...document.querySelector('#volumes').files],pass='synthetic only long password';
   phase='incomplete';await reject(()=>restoreJourneyVolumesDisk(s,f.slice(0,-1),pass,{explicit:true}),/VOLUME-INCOMPLET/);check(await s.meta(large.id)===null,'partial wrote GPX');await noTemp();
   phase='restore';const r=await restoreJourneyVolumesDisk(s,f,pass,{explicit:true});
   check(r.temporaryRemoved&&r.stagedBytes>65536&&r.meta.status==='stored'&&r.progress.token.ordinal===2&&!r.activationAuthorized&&await (await s.original(large.id)).text()===large.xml,'disk restoration');
   phase='cleanup';await noTemp();await dir.removeEntry(keep);return {id:large.id,xml:large.xml}
   }catch(e){throw Error('R28U '+phase+' '+e.name+': '+e.message)}
  },large);
  await q.reload();assert.ok(await q.evaluate(async disk=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),s=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-volumes-disk'});return await (await s.original(disk.id)).text()===disk.xml&&(await s.readProgress(disk.id)).token.ordinal===2},disk));
  console.log('RESULT-SPOOL R28U actual origin-private 264 MiB spool, exclusive lock, abandoned cleanup, incomplete restore cleanup, GPX/checkpoint readable after source deletion and reload');
  console.log('RESULT-VOLUMES R28T real downloaded set, separate profile, missing closure and out-of-order rejected before journey writes, exact GPX/progress');
  assert.equal(external.length,0);console.log('RESULT-BACKUP R28Q encrypted download, separate browser profile, exact GPX and progress, wrong password/tamper/truncation/duplicate rejected, reload; no external traffic');
 }finally{await src?.close();await dst?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
}

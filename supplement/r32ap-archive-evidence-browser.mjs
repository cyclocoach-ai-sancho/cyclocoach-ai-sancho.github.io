// Fabricated archives only. Real Chromium DOMParser, IndexedDB comparator,
// navigator.locks, OPFS and crypto; no real user data, no operational writer.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),outside=[],checks=[];let origin,browser,context,blocked=false;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 if(req.url==='/fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>R32AP fixture only</title>');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});context=await browser.newContext({viewport:{width:360,height:740}});
 context.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const p=await context.newPage();await p.goto(origin+'/fixture.html');
 const prepared=await p.evaluate(async()=>{
  const [{reviewArchivedFieldEvidence},{DATABASES,LOCAL_KEYS,ACTIVITY_DB,REPORT_DB,ROUTE_DB},{SNAPSHOT_SCHEMA},{encodeRecord},{createBackupVolumes},{makeFieldClosing,wrapFieldPayload},{prepareRouteContext},{makeDeviceReservation},{gpx,point,plan},{makeDeviceJournal,nativeSchemas,reportSchemas},{contextSchemas},{memoryStore},{analyzeSavedCoachReport},{deviceReportRow}]=await Promise.all([
   import('/native-activity/r32ap/archive-evidence-review.mjs'),import('/origin-backup/inventory-v6.mjs'),import('/origin-backup/snapshot-v6.mjs'),import('/origin-backup/record-v3.mjs'),import('/coach-route-forecast/long-distance/backup-volumes-v1.mjs'),import('/native-activity/r32ag/field-archive-format.mjs'),import('/native-activity/r32ab/context.mjs'),import('/native-activity/r32ac/device-context.mjs'),import('/coach-route-forecast/route-use-v4/fixtures.mjs'),import('/native-activity/r32x/fixtures.mjs'),import('/native-activity/r32ac/fixtures.mjs'),import('/native-activity/r32w/fixtures.mjs'),import('/native-activity/r32w/report.mjs'),import('/origin-backup/coach-report-validation-v1.mjs')]);
  const ids=['10000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000012'],modes=['TRAINING-IMPORTED','FREE-GPX'],start=1800000000000;
  const raw=gpx([{type:'trace',segments:[Array.from({length:21},(_,i)=>({...point(700000+i*10),ele:100+i*.15}))]}]),journals=[],reservations=[];
  for(let i=0;i<2;i++){
   const j=await makeDeviceJournal({id:ids[i],start:start+i*86400000,n:12});journals.push(j);
   const token=await prepareRouteContext({explicit:true,mode:modes[i],candidates:[{source:'imported',id:'route',bytes:raw,itemIndex:0}],planBytes:i===0?new TextEncoder().encode(JSON.stringify(plan())):null,selectedId:'route'});
   reservations.push([ids[i],await makeDeviceReservation(token,{explicit:true,activityId:ids[i],startAt:j.header.startAt})])
  }
  const store=memoryStore(...journals),reports=[];for(const id of ids)reports.push([id,deviceReportRow(await analyzeSavedCoachReport(store,id,{explicit:true}))]);
  const native=[{name:'analyses',rows:[]},{name:'events',rows:journals.flatMap(j=>j.rows.map(r=>[[r.id,r.seq],r]))},{name:'sessions',rows:journals.map(j=>[j.header.id,j.header])}];
  const manifest={schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0},frames=[],frame=x=>{const b=encodeRecord(x),h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
  for(const [name,stores,schema] of [[ACTIVITY_DB,native,nativeSchemas()],[REPORT_DB,[{name:'fits',rows:[]},{name:'reports',rows:reports}],reportSchemas()],[ROUTE_DB,[{name:'reservations',rows:reservations},{name:'terrains',rows:[]}],contextSchemas()]]){
   const d=manifest.databases.find(x=>x.name===name);d.version=1;d.stores=schema.map((s,i)=>({...s,count:stores[i].rows.length}));for(const s of stores)for(const row of s.rows){frames.push(...frame(row));manifest.rowCount++}
  }
  const pass='synthetic R32AP archive only',files=[];for await(const v of createBackupVolumes(wrapFieldPayload(new Blob(['CCAISNP6',...frame(manifest),...frames])),pass,{explicit:true,volumeBytes:65536,beforeFinish:async()=>makeFieldClosing(manifest)}))files.push(v.file);
  const root=await navigator.storage.getDirectory(),sibling=await root.getDirectoryHandle('ccai-r32af-field-v1',{create:true}),oldSpool=await sibling.getDirectoryHandle('cyclocoach-volume-spool-v1',{create:true}),name='stage-'+'f'.repeat(32)+'.tmp',file=await oldSpool.getFileHandle(name,{create:true}),w=await file.createWritable();await w.write('unchanged field sentinel');await w.close();
  window.syntheticR32AP={reviewArchivedFieldEvidence,files,pass,ids,modes,manifestRows:manifest.rowCount,sibling:oldSpool,name};
  return {volumes:files.length,rows:manifest.rowCount,initialDbs:await indexedDB.databases(),secure:isSecureContext}
 });
 assert.ok(prepared.volumes>=2&&prepared.secure);assert.deepEqual(prepared.initialDbs,[]);checks.push('real-domparser-imported-modes-and-authenticated-archive');
 blocked=true;await context.setOffline(true);
 const report=await p.evaluate(async()=>{
  const x=window.syntheticR32AP,results=[];
  for(let i=0;i<x.ids.length;i++){
   const result=await x.reviewArchivedFieldEvidence([...x.files].reverse(),x.pass,{explicit:true,atRest:true,idleConfirmed:true,activityId:x.ids[i]});
   if(result.review.mode!==x.modes[i]||!result.review.contextBindingVerified||!result.review.reportBindingVerified||!result.archiveAuthenticated||!result.temporaryRemoved||result.liveDatabaseOpened||result.review.status!=='BILAN-NON-FOURNI'||result.archiveRows!==x.manifestRows||result.liveRestorePerformed||result.review.routeIdentityProven)throw Error('REVIEW');
   results.push({mode:result.review.mode,report:result.archiveStatus,rows:result.archiveRows,temporaryRemoved:result.temporaryRemoved})
  }
  const root=await navigator.storage.getDirectory(),dedicated=await root.getDirectoryHandle('ccai-r32ap-evidence-review-v1'),dir=await dedicated.getDirectoryHandle('cyclocoach-volume-spool-v1'),remaining=[];for await(const [n] of dir.entries())remaining.push(n);
  const preserved=await(await(await x.sibling.getFileHandle(x.name)).getFile()).text(),locks=await navigator.locks.query();
  return {results,remaining,preserved,dbs:await indexedDB.databases(),locks:locks.held.map(x=>x.name),offline:!navigator.onLine}
 });
 assert.deepEqual(report.results.map(x=>x.mode),['TRAINING-IMPORTED','FREE-GPX']);assert.deepEqual(report.remaining,[]);assert.equal(report.preserved,'unchanged field sentinel');assert.deepEqual(report.dbs,[]);assert.ok(!report.locks.some(x=>x.includes('cyclocoach-terrain-ble-owner-v1')||x.includes('ccai-r32ap-evidence-review-v1')));assert.ok(report.offline);assert.equal(outside.length,0);
 checks.push('offline-imported-and-free-gpx-review','real-opfs-cleanup-other-spool-preserved','no-live-indexeddb-or-held-locks');
 console.log(JSON.stringify({schema:'R32AP-Chromium-synthetic-archive-review-v1',checks,prepared,report,externalRequests:outside.length,physicalAndroidValidated:false,activationAuthorized:false}));
}finally{await context?.close();await browser?.close();await new Promise(r=>server.close(r))}

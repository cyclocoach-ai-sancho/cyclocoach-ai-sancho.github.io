// Fabricated GPS events through real DEVICE writers; stable field partition
// recovered across a reload. No real data and no public page.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),path='/native-activity/banc-r32af/index.html',outside=[];let base,browser,ctx;
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,base),p=resolve(root,u.pathname.slice(1));if(u.search||relative(root,p).startsWith('..'))throw Error();
 if(u.pathname===path){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>R32AF loopback fixture</title>');return}
 if(!p.endsWith('.mjs'))throw Error();res.writeHead(200,{'Content-Type':'text/javascript'});res.end(await readFile(p))
 }catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});ctx=await browser.newContext({viewport:{width:360,height:740}});ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 const p=await ctx.newPage();await p.goto(base+path);
 const first=await p.evaluate(async()=>{
  const {createFieldNamespace}=await import('/native-activity/r32af/field-namespace.mjs'),{ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING}=await import('/origin-backup/inventory-v6.mjs');
  const {RECOVERY_JOURNAL_DB}=await import('/startup/recovery-gate-v1.mjs'),{createRouteContextDeviceBank}=await import('/native-activity/r32ad/device-context-bank.mjs'),{createCoachReportDeviceBank}=await import('/native-activity/r32x/device-report-bank.mjs');
  const {makeGeneratedContext}=await import('/native-activity/r32ac/fixtures.mjs'),{prepareRouteContext}=await import('/native-activity/r32ab/context.mjs'),{gpx,route,plan}=await import('/coach-route-forecast/route-use-v4/fixtures.mjs'),{START,sampleEvents}=await import('/native-activity/r32x/fixtures.mjs');
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const sentinels=[ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING,RECOVERY_JOURNAL_DB];
  for(const name of sentinels){const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('sentinel').add({private:'unchanged'},'key');(await req(r)).close()}
  localStorage.setItem('cyclocoach-known-ble-v1','private-settings');
  const opfs=await navigator.storage.getDirectory(),live=await opfs.getDirectoryHandle('cyclocoach-volume-spool-v1',{create:true}),handle=await live.getFileHandle('stage-00000000000000000000000000000000.tmp',{create:true}),w=await handle.createWritable();await w.write('private-spool');await w.close();
  const rawOpen=IDBFactory.prototype.open,opens=[];IDBFactory.prototype.open=function(n,...args){opens.push(n);return rawOpen.call(this,n,...args)};
  const ns=createFieldNamespace({explicit:true}),bank=createRouteContextDeviceBank({explicit:true,idb:ns.idb}),reports=createCoachReportDeviceBank({explicit:true,idb:ns.idb,nativeStore:bank.store});
  const f=await makeGeneratedContext(),raw=gpx([route(),route(700000,700200,100,103)]),planBytes=new TextEncoder().encode(JSON.stringify(plan()));
  const training=await prepareRouteContext({explicit:true,mode:'TRAINING-IMPORTED',candidates:[{source:'imported',id:'selected',bytes:raw,itemIndex:1}],selectedId:'selected',planBytes});
  const free=await prepareRouteContext({explicit:true,mode:'FREE-GPX',candidates:[{source:'imported',id:'free',bytes:gpx([route()]),itemIndex:0}],selectedId:'free',terrain:f.terrainToken.terrain,explicitTerrain:true});
  const modes=[[f.token,f.terrainToken],[training,null],[free,f.terrainToken],[null,null]],ids=[],heads=[];
  for(let i=0;i<modes.length;i++){
   const [token,mnt]=modes[i],at=START+i*86400000;bank.choose(token,mnt);const release=await bank.acquire();let saved;
   try{saved=await bank.store.start({at});const id=saved.header.id;ids.push(id);const written=await bank.store.append(id,{expectedHead:saved.header.head,events:sampleEvents({start:at,n:20})});
    if(i<3){const stop=await bank.store.finish(id,{at:at+21000,expectedHead:written.header.head});if(stop.header.status!=='STOPPED')throw Error('STOP');heads.push(stop.header.head);await reports.save(id,{explicit:true})}
    else heads.push(written.header.head);
   }finally{release();await navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive'},()=>{})}
  }
  const fieldDir=await ns.storage.getDirectory(),marker=await fieldDir.getFileHandle('retained.txt',{create:true}),m=await marker.createWritable();await m.write('field-only');await m.close();
  return {ids,heads,opens,sentinels,fieldNames:(await ns.idb.databases()).map(x=>x.name).sort(),publicAccessAuthorized:ns.publicAccessAuthorized}
 });
 assert.equal(first.ids.length,4);assert.equal(first.publicAccessAuthorized,false);assert.ok(first.opens.length>0&&first.opens.every(x=>x.startsWith('ccai-r32af-field-v1-')));console.log('R32AF: four simulated contexts committed, one unclosed; reloading.');
 await p.reload();
 const second=await p.evaluate(async({ids,heads,sentinels})=>{
  const {createFieldNamespace,FIELD_PREFIX}=await import('/native-activity/r32af/field-namespace.mjs'),{classifyNames}=await import('/origin-backup/inventory-v6.mjs'),{createRouteContextDeviceBank}=await import('/native-activity/r32ad/device-context-bank.mjs'),{createCoachReportDeviceBank}=await import('/native-activity/r32x/device-report-bank.mjs'),{captureSnapshot}=await import('/origin-backup/snapshot-v6.mjs'),{exportWithReceipt,verifySavedOriginVolumes}=await import('/origin-backup/saved-copy-v6.mjs'),{restoreSelectedOriginVolumes,listAllRecoveryCandidates}=await import('/origin-backup/selected-restore-v6.mjs'),{assertExactBlob}=await import('/coach-route-forecast/long-distance/verified-seal-v1.mjs');
  const rawOpen=IDBFactory.prototype.open,opens=[];IDBFactory.prototype.open=function(n,...args){opens.push(n);return rawOpen.call(this,n,...args)};
  const ns=createFieldNamespace({explicit:true}),bank=createRouteContextDeviceBank({explicit:true,idb:ns.idb}),reports=createCoachReportDeviceBank({explicit:true,idb:ns.idb,nativeStore:bank.store});
  const list=await bank.store.list(),bindings=[];
  for(let i=0;i<ids.length;i++){const j=await bank.store.read(ids[i]);if(j.header.head!==heads[i])throw Error('HEAD');const c=await bank.context(ids[i]);bindings.push(c?.mode??'FREE-GPS')}
  if(list.length!==4||list.filter(h=>h.status==='RECORDING').length!==1)throw Error('LIST');
  let release=await bank.acquire();try{const id=ids[3],v=await bank.store.read(id),at=v.header.lastAt+1000,interrupted=await bank.store.recover(id,{at,expectedHead:v.header.head});if(interrupted.header.status!=='INTERRUPTED')throw Error('INTERRUPT');
   const saved=await bank.store.finish(id,{at:at+1000,expectedHead:interrupted.header.head});if(saved.header.status!=='STOPPED')throw Error('STOP');await reports.save(id,{explicit:true});
  }finally{release();await navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive'},()=>{})}
  for(const id of ids){const r=await reports.read(id);if(!r?.verified)throw Error('REPORT')}
  release=await bank.acquire();let rows,volumes,candidates;try{
   const capture={explicit:true,idleConfirmed:true,idb:ns.idb,storage:ns.settings},before=await captureSnapshot(capture),files=[];let receipt;
   const secret='R32AF-fabricated-'+crypto.randomUUID();for await(const v of exportWithReceipt(secret,secret,{...capture,volumeBytes:262144})){files.push(v.file);if(v.final)receipt=v.receipt}
   const isolated={explicit:true,idb:ns.idb,storage:ns.storage,locks:ns.backupLocks},proof=await verifySavedOriginVolumes(files,secret,{...isolated,receipt});if(!proof.exactGeneratedSetVerified||proof.rows!==before.manifest.rowCount)throw Error('RECEIPT');
   const copy=await restoreSelectedOriginVolumes(files.slice().reverse(),secret,{...isolated,isolatedConfirmed:true});if(copy.status!=='VERIFIED'||copy.rows!==before.manifest.rowCount||copy.liveRestorePerformed!==false)throw Error('COPY');
   await assertExactBlob(before.blob,(await captureSnapshot(capture)).blob);
   candidates=await listAllRecoveryCandidates({explicit:true,idb:ns.idb});if(candidates.length!==1||candidates[0].status!=='VERIFIED')throw Error('CANDIDATE');
   rows=copy.rows;volumes=files.length;
  }finally{release();await navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive'},()=>{})}
  const fieldDir=await ns.storage.getDirectory(),marker=await(await fieldDir.getFileHandle('retained.txt')).getFile();if(await marker.text()!=='field-only')throw Error('FIELD-RETAINED');
  const inv=classifyNames(await indexedDB.databases(),[]);if(!inv.unknownDatabases.some(x=>x.startsWith(FIELD_PREFIX)))throw Error('PRODUCTION-FAIL-CLOSED');
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});let unchanged=0;
  for(const n of sentinels){const db=await req(rawOpen.call(indexedDB,n));try{const v=await req(db.transaction('sentinel').objectStore('sentinel').get('key'));if(v.private==='unchanged')unchanged++}finally{db.close()}}
  const root=await navigator.storage.getDirectory(),live=await root.getDirectoryHandle('cyclocoach-volume-spool-v1'),h=await live.getFileHandle('stage-00000000000000000000000000000000.tmp');
  return {bindings,rows,volumes,opens,unchanged,setting:localStorage.getItem('cyclocoach-known-ble-v1'),spool:await(await h.getFile()).text(),candidates:candidates.length,stopped:(await bank.store.list()).filter(h=>h.status==='STOPPED').length}
 },first);
 assert.deepEqual(second.bindings,['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS']);assert.equal(second.stopped,4);
 assert.equal(second.unchanged,5);assert.equal(second.setting,'private-settings');assert.equal(second.spool,'private-spool');assert.ok(second.opens.every(x=>x.startsWith('ccai-r32af-field-v1-')));assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R32AF-FIELD-NAMESPACE-OK',simulatedModes:second.bindings,stopped:second.stopped,rows:second.rows,volumes:second.volumes,restoredCopies:second.candidates,productionSentinelsUnchanged:second.unchanged,productionDatabaseOpens:0,externalRequests:outside.length,persistedAfterReload:true,physicalRecordingValidated:false,publicAccessAuthorized:false,activationAuthorized:false}));
}finally{await ctx?.close();await browser?.close();await new Promise(r=>server.close(r))}

// Synthetic desktop Chromium fixture; actual local schemas, no user FITs/coordinates.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
import {makePackV4} from '../coach-route-choice/policy-v4/pack-v4.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),box=[48.98,.08,49.03,.13],nodes=[[49,.1],[49,.11],[49.01,.11],[49.01,.1]].map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:i===0?Object.fromEntries(Array.from({length:50},(_,j)=>['fixture'+j,'x'.repeat(1800)])): {}})),ways=nodes.map((n,i)=>({type:'way',id:i+10,nodes:[n.id,nodes[(i+1)%nodes.length].id],tags:{highway:'tertiary'}}));
const pack=await makePackV4({dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',boxes:[box],nodes,ways,relations:[]},box,{id:'zone',source:'synthetic only'});
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Synthetic backup fixture</title>');return}
 if(u.pathname==='/fixture.json'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(pack);return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,profile=await mkdtemp(path.join(tmpdir(),'r29w-chromium-'));let context,report;
try{
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{window.api={v1:await import('/origin-backup/snapshot-v1.mjs'),oldRestore:await import('/origin-backup/staging-v1.mjs'),v2:await import('/origin-backup/snapshot-v2.mjs'),v3:await import('/origin-backup/snapshot-v3.mjs'),restoreV2:await import('/origin-backup/staging-v2.mjs'),restore:await import('/origin-backup/staging-v3.mjs'),recovery:await import('/origin-backup/recovery-v3.mjs'),inventory:await import('/origin-backup/inventory-v3.mjs'),map:await import('/coach-route-choice/policy-v4/map-catalog-v4.mjs'),memory:await import('/coach-route-choice/policy-v4/route-choice-memory-v4.mjs'),pack:await import('/coach-route-choice/policy-v4/pack-v4.mjs'),history:await import('/coach-route-choice/policy-v4/route-history-v4.mjs'),loops:await import('/coach-route-choice/policy-v4/loop-candidates-v4.mjs'),raw:await(await fetch('/fixture.json')).text()}});
 await context.setOffline(true);
 page.on('console',m=>{if(m.text().startsWith('fixture:'))console.log(m.text())});
 report=await page.evaluate(async()=>{
  const {v1,oldRestore,v2,v3,restoreV2,restore,recovery,inventory,map,memory,pack,history,loops,raw}=window.api,pass='synthetic backup secret only',checks=[];
  const ck=(b,m)=>{if(!b)throw Error(m)},request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  const read=(db,store,fn)=>new Promise((ok,no)=>{const t=db.transaction(store,'readonly'),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)});
  const refuse=async(fn,label)=>{try{await fn();throw Error('unexpected-success')}catch(e){ck(e.message!=='unexpected-success',label);checks.push(label)}};
  const mark=x=>{checks.push(x);console.log('fixture: '+x)};
  async function collect(api){const files=[];for await(const v of api.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:131072})){ck(v.proof.localReadbackVerified,'volume-readback');files.push(v.file);if(v.final)ck(v.proof.allGeneratedVolumesReadbackVerified,'closure')};return files}
  const create=indexedDB.open('CycloCoach',1);create.onupgradeneeded=()=>{const r=create.result.createObjectStore('rides');r.add({bytes:new Uint8Array(90000).fill(17).buffer},'fixture');create.result.createObjectStore('settings').add({id:'fixture',value:1},'fixture')};(await request(create)).close();
  localStorage.setItem(inventory.LOCAL_KEYS[0],'synthetic-settings');
  const oldFiles=await collect(v1);mark('v1-export');
  const mc=map.mapCatalogV4(),meta=(await pack.verifyPackV4(raw)).meta,install=await mc.install(raw,{expectedSha:meta.sha256,explicit:true});
  const {graph}=await pack.rebuildV4FromPacks([raw]),h=await history.prepareRouteHistoryV4([raw]),route=loops.generateLoopsV4(graph,{root:1,minKm:2,maxKm:6,targetKm:4}).candidates[0],evalRoute=h.evaluateRoute(route),mem=memory.routeChoiceMemoryV4(),fit='f'.repeat(64);
  await mem.presented({proposalId:'fixture-proposal',evaluation:evalRoute,atMs:100,displayed:true});await mem.choice({proposalId:'fixture-proposal',kind:'SELECTED',atMs:101,explicit:true});
  h.addRide({id:fit,activityKind:'road',segments:[Array.from({length:41},(_,i)=>({lat:49,lon:.102+i*.0001,time:100+i}))]});
  await mem.associateFit({proposalId:'fixture-proposal',history:h,route,fitDigest:fit,atMs:102,explicit:true});
  const oldProof=await oldRestore.restoreOriginVolumes(oldFiles,pass,{explicit:true});ck(oldProof.status==='VERIFIED'&&oldProof.rows===2,'old-recovery');mark('v1-still-restorable');
  const legacy=await v2.captureSnapshot({explicit:true,idleConfirmed:true});const v2Files=await collect(v2);const v2Proof=await restoreV2.restoreOriginVolumes(v2Files,pass,{explicit:true});ck(v2Proof.rows===10&&v2Proof.status==='VERIFIED','v2-legacy');mark('v2-still-restorable');
  const snap=await v3.captureSnapshot({explicit:true,idleConfirmed:true});ck(snap.manifest.databases.length===31&&snap.manifest.databases.filter(d=>d.version!==null).length===3&&snap.manifest.rowCount===10,'v3-inventory');
  ck(snap.blob.size<legacy.blob.size,'size-reduction');mark('compact-exact-format');
  await refuse(async()=>{for await(const _ of v3.exportOriginSnapshot(pass,'mismatch',{explicit:true,idleConfirmed:true})){}},'confirmation-refused');
  const files=await collect(v3);ck(files.length>=2,'multivolume');mark('v3-multivolume-readback');
  await refuse(()=>restore.restoreOriginVolumes(files.slice(0,-1),pass,{explicit:true}),'missing-finish-refused');ck((await recovery.listRecoveryCandidates({explicit:true})).length===0,'no-candidate');
  const first=await restore.restoreOriginVolumes(files,pass,{explicit:true});ck(first.rows===10&&first.verifiedAfterTemporaryRemoval&&first.liveRestorePerformed===false,'first-restore');
  ck((await mc.readPack(install.revision,meta.id)).raw===raw&&(await mem.snapshot()).associated===1,'live-unchanged');mark('sources-unchanged');
  // Simulated purge confined to this fresh temporary browser profile.
  for(const n of ['CycloCoach',inventory.MAP_DB,inventory.MEMORY_DB])await request(indexedDB.deleteDatabase(n));localStorage.removeItem(inventory.LOCAL_KEYS[0]);
  const second=await restore.restoreOriginVolumes(files,pass,{explicit:true});ck(second.status==='VERIFIED'&&second.id!==first.id&&(await inventory.inspectOrigin({explicit:true})).databases.every(d=>d.version===null),'isolated-after-purge');mark('restore-after-fixture-purge');
  const db=await request(indexedDB.open(inventory.STAGING));let rows;try{const candidate=await read(db,'candidates',s=>s.get(second.id));ck(candidate.status==='VERIFIED','candidate-state');
   // Read only the second candidate's rows by exact key, not another candidate.
   rows=[];for(let i=0;i<candidate.manifest.rowCount;i++)rows.push(await read(db,'rows',s=>s.get([second.id,i])));
  }finally{db.close()}
  const fitRow=rows.find(r=>r.database==='CycloCoach'&&r.store==='rides');ck(new Uint8Array(fitRow.value.bytes).length===90000&&new Uint8Array(fitRow.value.bytes).every(x=>x===17),'fit-bytes');
  // Fixture-only rehydration into separate test names, never the live databases.
  async function cloneSource(name,target,stores){const r=indexedDB.open(target,1);r.onupgradeneeded=()=>{for(const s of stores)r.result.createObjectStore(s,s==='events'?{autoIncrement:true}:undefined)};const d=await request(r);try{await new Promise((ok,no)=>{const tx=d.transaction(stores,'readwrite');tx.oncomplete=ok;tx.onabort=()=>no(tx.error);for(const row of rows.filter(x=>x.database===name))tx.objectStore(row.store).add(row.value,row.key)})}finally{d.close()}}
  const mapName=inventory.MAP_DB+'-fixture-r29w',memName=inventory.MEMORY_DB+'-fixture-r29w';await cloneSource(inventory.MAP_DB,mapName,['revisions','metadata','payloads']);await cloneSource(inventory.MEMORY_DB,memName,['footprints','proposals','events']);
  const mc2=map.mapCatalogV4({dbName:mapName}),mem2=memory.routeChoiceMemoryV4({dbName:memName}),pack2=await mc2.readPack(install.revision,meta.id),m2=await mem2.snapshot(),comparison=await mem2.compare(evalRoute.footprint);
  ck(pack2.raw===raw&&m2.count===1&&m2.selected===1&&m2.associated===1&&m2.eventCount===3&&comparison.groups.presented.exactCoverageRepeats===1,'semantic-readback');
  const inv=await inventory.inspectOrigin({explicit:true});ck(inv.databases.every(d=>d.version===null)&&inv.excludedFixtureCount>=2,'live-not-recreated');mark('fixture-adapters-reopened');
  ck((await recovery.listRecoveryCandidates({explicit:true})).filter(c=>c.status==='VERIFIED').length===2,'recovery-v3');
  const oldAgain=await restoreV2.restoreOriginVolumes(v2Files,pass,{explicit:true});ck(oldAgain.status==='VERIFIED'&&oldAgain.rows===10,'v2-after-v3');mark('v2-restored-after-v3');
  return {checks,v2Bytes:legacy.blob.size,v3Bytes:snap.blob.size,databasesInventoried:31,presentDatabases:3,rows:10,volumes:files.length,oldRows:oldProof.rows,mapPacks:1,proposalEvents:m2.eventCount,offline:!navigator.onLine,liveRestorePerformed:false,androidValidated:false,activationAuthorized:false}
 });
 if(!report.offline||report.liveRestorePerformed||report.activationAuthorized)throw Error('RESULT');
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
console.log(JSON.stringify({schema:'R29W-synthetic-backup-v3-v1',...report,temporaryProfileRemoved:true}));

// Fresh, disposable Chromium contexts. The actual user origin is never opened.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
import {makePackV4} from '../coach-route-choice/policy-v4/pack-v4.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dir=await mkdtemp(path.join(tmpdir(),'r30c-encrypted-fixture-')),box=[48.98,.08,49.03,.13],nodes=[[49,.1],[49,.11],[49.01,.11],[49.01,.1]].map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:i===0?Object.fromEntries(Array.from({length:50},(_,j)=>['fixture'+j,'x'.repeat(1800)])): {}})),ways=nodes.map((n,i)=>({type:'way',id:i+10,nodes:[n.id,nodes[(i+1)%nodes.length].id],tags:{highway:'tertiary'}}));
const pack=await makePackV4({dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',boxes:[box],nodes,ways,relations:[]},box,{id:'zone',source:'synthetic only'});
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Synthetic empty-profile test</title><input id="files" type="file" multiple>');return}
 if(u.pathname==='/fixture.json'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(pack);return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,pass='synthetic backup secret only';let browser,source,target,report;
async function load(c){await c.setOffline(false);const p=await c.newPage();await p.goto(origin);await p.evaluate(async()=>{window.api={v3:await import('/origin-backup/snapshot-v3.mjs'),preflight:await import('/origin-backup/empty-origin-preflight-v1.mjs'),fixture:await import('/supplement/r30c-empty-origin-fixture.mjs'),journey:await import('/coach-route-forecast/long-distance/storage-v1.mjs'),importer:await import('/coach-route-forecast/long-distance/import-v1.mjs'),list:await import('/coach-route-forecast/long-distance/journey-list-v1.mjs'),map:await import('/coach-route-choice/policy-v4/map-catalog-v4.mjs'),memory:await import('/coach-route-choice/policy-v4/route-choice-memory-v4.mjs'),pack:await import('/coach-route-choice/policy-v4/pack-v4.mjs'),history:await import('/coach-route-choice/policy-v4/route-history-v4.mjs'),loops:await import('/coach-route-choice/policy-v4/loop-candidates-v4.mjs'),raw:await(await fetch('/fixture.json')).text()}});await c.setOffline(true);return p}
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});source=await browser.newContext({serviceWorkers:'block'});const p=await load(source);
 const expected=await p.evaluate(async pass=>{
  const {v3,preflight,journey,importer,map,memory,pack,history,loops,raw}=window.api,request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const seed=indexedDB.open('CycloCoach',1);seed.onupgradeneeded=()=>{seed.result.createObjectStore('rides',{keyPath:'id'}).add({id:'fiction',buffer:new Uint8Array(90000).fill(17).buffer});seed.result.createObjectStore('settings',{keyPath:'id'}).add({id:'fixture',value:{fiction:true}})};(await request(seed)).close();
  const gpx='<gpx><trk><trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg><trkseg><trkpt lat="49.002" lon="0"/></trkseg></trk></gpx>',j=journey.journeyStore(),imported=await importer.importJourney(j,new Blob([gpx],{type:'application/gpx+xml'}),{selection:'track-0',explicit:true});await j.saveProgress(imported.meta.id,1,2,{explicit:true,expectedRevision:0});
  localStorage.setItem('CCAI-R28P-current-v1',JSON.stringify({schema:'CCAI-R28P-current-v1',id:imported.meta.id,mapRevision:null}));localStorage.setItem('cyclocoach-known-ble-v1','fiction only');
  const mc=map.mapCatalogV4(),meta=(await pack.verifyPackV4(raw)).meta,install=await mc.install(raw,{expectedSha:meta.sha256,explicit:true});
  const {graph}=await pack.rebuildV4FromPacks([raw]),h=await history.prepareRouteHistoryV4([raw]),route=loops.generateLoopsV4(graph,{root:1,minKm:2,maxKm:6,targetKm:4}).candidates[0],evalRoute=h.evaluateRoute(route),mem=memory.routeChoiceMemoryV4(),fit='f'.repeat(64);
  await mem.presented({proposalId:'fixture-proposal',evaluation:evalRoute,atMs:100,displayed:true});await mem.choice({proposalId:'fixture-proposal',kind:'SELECTED',atMs:101,explicit:true});
  h.addRide({id:fit,activityKind:'road',segments:[Array.from({length:41},(_,i)=>({lat:49,lon:.102+i*.0001,time:100+i}))]});
  await mem.associateFit({proposalId:'fixture-proposal',history:h,route,fitDigest:fit,atMs:102,explicit:true});
  const snap=await v3.captureSnapshot({explicit:true,idleConfirmed:true}),digest=await preflight.recoverySnapshotDigest(snap.blob),encoded=[];
  for await(const v of v3.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:131072})){const bytes=new Uint8Array(await v.file.arrayBuffer());let str='';for(let i=0;i<bytes.length;i+=32768)str+=String.fromCharCode(...bytes.subarray(i,i+32768));encoded.push(btoa(str))}
  return {digest,encoded,journeyId:imported.meta.id,gpx,revision:install.revision,packId:meta.id,rowCount:snap.manifest.rowCount,databases:snap.manifest.databases.filter(d=>d.version!==null).length,footprint:evalRoute.footprint}
 },pass);
 const files=[];for(const [i,s] of expected.encoded.entries()){const f=path.join(dir,'renamed-'+i+'.bin');await writeFile(f,Buffer.from(s,'base64'));files.push(f)}delete expected.encoded;
 target=await browser.newContext({serviceWorkers:'block'});let q=await load(target);await q.locator('#files').setInputFiles(files.slice().reverse());
 q.on('console',m=>{if(m.text().startsWith('fixture:'))console.log(m.text())});
 report=await q.evaluate(async({pass,expected})=>{
  const {preflight,fixture,v3}=window.api,files=[...document.querySelector('#files').files],checks=[],ck=(b,m)=>{if(!b)throw Error(m)},mark=x=>{checks.push(x);console.log('fixture: '+x)},request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  const create=async name=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('sentinel').add(17,'fixture');(await request(r)).close()};
  const refusal=async(fn,label,pattern)=>{try{await fn();throw Error('unexpected-success')}catch(e){ck(pattern.test(e.message),label+' '+e.message);mark(label)}};
  const inspect=()=>preflight.inspectEmptyRecoveryTarget({explicit:true}),plan=()=>preflight.prepareEmptyOriginRestore(files,pass,{explicit:true}),materialize=(options={})=>fixture.materializeEmptyLoopbackFixture(files,pass,{explicit:true,fixtureOnly:true,exclusiveFixtureConfirmed:true,...options});
  ck((await inspect()).empty,'fresh-profile');mark('fresh-profile-empty');
  await create('CycloCoach');await refusal(plan,'known-database-conflict',/CIBLE-NON-VIDE/);ck((await inspect()).existingDatabases===1,'existing-preserved');await request(indexedDB.deleteDatabase('CycloCoach'));
  await create('cyclocoach-unknown-fixture');await refusal(plan,'unknown-database-conflict',/CIBLE-NON-VIDE/);await request(indexedDB.deleteDatabase('cyclocoach-unknown-fixture'));
  localStorage.setItem('cyclocoach-known-ble-v1','keep');await refusal(plan,'existing-setting-conflict',/CIBLE-NON-VIDE/);ck(localStorage.getItem('cyclocoach-known-ble-v1')==='keep','setting-preserved');localStorage.removeItem('cyclocoach-known-ble-v1');
  await create('unrelated-fixture');localStorage.setItem('unrelated-setting','keep');ck((await inspect()).empty,'unrelated-does-not-block');
  await refusal(()=>preflight.prepareEmptyOriginRestore(files,pass,{explicit:true,progress:(n,t,k)=>{if(k==='structure'&&n===1)localStorage.setItem('cyclocoach-known-ble-v1','appeared')}}),'target-changed-during-preflight',/CIBLE-MODIFIEE/);ck(localStorage.getItem('cyclocoach-known-ble-v1')==='appeared','new-setting-preserved');localStorage.removeItem('cyclocoach-known-ble-v1');
  const before=await plan();ck(before.eligibleForEmptyTargetTest&&before.snapshotDigest===expected.digest&&before.rows===expected.rowCount&&before.databases===expected.databases&&!before.operationalRestoreAuthorized&&before.temporaryRemoved,'plan-proof');mark('read-only-preflight-exact');
  const ctl=new AbortController();await refusal(()=>materialize({signal:ctl.signal,progress:(n,t,k)=>{if(k==='materialisation-fixture'&&n===1)ctl.abort()}}),'normal-interruption-rollback',/INTERROMPU|CIBLE-LOCAL-MODIFIEE/);
  const names=(await indexedDB.databases()).map(x=>x.name);ck((await inspect()).empty&&names.length===1&&names[0]==='unrelated-fixture'&&localStorage.getItem('unrelated-setting')==='keep','rollback-exact');mark('rollback-unrelated-preserved');
  const proof=await materialize();ck(proof.exactTargetSnapshot&&proof.rows===expected.rowCount&&proof.databases===expected.databases&&proof.localKeysWritten===2&&!proof.realUserDataRestored&&!proof.operationalRestoreAuthorized,'materialization-proof');mark('actual-target-names-exact');
  await refusal(plan,'second-restore-refused',/CIBLE-NON-VIDE/);
  ck(await preflight.recoverySnapshotDigest((await v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob)===expected.digest,'repeat-no-change');mark('duplicate-attempt-no-change');
  return {checks,proof,offline:!navigator.onLine};
 },{pass,expected});
 // Reopen applications from a fresh page in the target context after the staging
 // fixtures were deleted. No activation or navigation.
 await q.close();q=await load(target);
 const reopen=await q.evaluate(async expected=>{
  const {v3,preflight,journey,list,map,memory,raw}=window.api,ck=(b,m)=>{if(!b)throw Error(m)},j=journey.journeyStore(),meta=await j.audit(expected.journeyId),checkpoint=await j.readProgress(expected.journeyId),catalog=await list.listJourneyPage(),mc=map.mapCatalogV4(),m=memory.routeChoiceMemoryV4(),ms=await m.snapshot(),cmp=await m.compare(expected.footprint);
  ck(meta.id===expected.journeyId&&meta.status==='stored'&&(await j.original(expected.journeyId)).text&&await(await j.original(expected.journeyId)).text()===expected.gpx&&checkpoint.token.ordinal===2&&catalog.items.some(x=>x.id===expected.journeyId),'actual-journey');
  ck((await mc.readPack(expected.revision,expected.packId)).raw===raw&&ms.eventCount===3&&ms.associated===1&&cmp.groups.presented.exactCoverageRepeats===1,'actual-v4-adapters');
  ck(await preflight.recoverySnapshotDigest((await v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob)===expected.digest,'exact-after-reload');
  const pointer=JSON.parse(localStorage.getItem('CCAI-R28P-current-v1'));ck(pointer.id===expected.journeyId&&pointer.mapRevision===null&&localStorage.getItem('unrelated-setting')==='keep','restored-settings');
  const n=await indexedDB.databases();ck(n.every(x=>!x.name.includes('fixture-r30a-')&&!x.name.startsWith('cc-origin-r21q-r30a-'))&&n.some(x=>x.name==='unrelated-fixture'),'no-fixture-residue');
  return {journeyAdapterReopened:true,checkpointRestored:true,mapAdapterReopened:true,choiceAdapterReopened:true,exactAfterReload:true,unrelatedPreserved:true,offline:!navigator.onLine}
 },expected);
 const sourceUnchanged=await p.evaluate(async digest=>await window.api.preflight.recoverySnapshotDigest((await window.api.v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob)===digest,expected.digest);
 if(!sourceUnchanged||!report.offline||!reopen.offline)throw Error('RESULT');report={...report,...reopen,sourceUnchanged,androidValidated:false,realUserDataRestored:false,activationAuthorized:false};
}finally{await target?.close();await source?.close();await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
console.log(JSON.stringify({schema:'R30C-empty-loopback-profile-v1',...report,fixtureProfilesClosed:true,fixtureDownloadsRemoved:true}));

// Actual IndexedDB autoIncrement behavior and real route-choice adapter on fiction.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Synthetic journal fixture</title>');return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,profile=await mkdtemp(path.join(tmpdir(),'r30b-chromium-'));let context,report;
try{
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{window.api={v3:await import('/origin-backup/snapshot-v3.mjs'),inventory:await import('/origin-backup/inventory-v3.mjs'),rehydrate:await import('/origin-backup/rehydrate-fixture-v1.mjs'),policy:await import('/origin-backup/auto-increment-policy-v1.mjs'),validation:await import('/origin-backup/v4-backup-validation.mjs'),cryptoApi:await import('/supplement/container.mjs'),memory:await import('/coach-route-choice/policy-v4/route-choice-memory-v4.mjs'),canonical:await import('/coach-route-choice/policy-v4/pack-v4.mjs')}});
 await context.setOffline(true);page.on('console',m=>{if(m.text().startsWith('fixture:'))console.log(m.text())});
 report=await page.evaluate(async()=>{
  const {v3,inventory,rehydrate,policy,validation,cryptoApi,memory,canonical}=window.api,pass='synthetic backup secret only',checks=[],source=inventory.MEMORY_DB,reference=source+'-fixture-r30b-reference';
  const ck=(b,m)=>{if(!b)throw Error(m)},request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))}),mark=x=>{checks.push(x);console.log('fixture: '+x)},same=(a,b)=>canonical.canonicalV4(a)===canonical.canonicalV4(b);
  const f={schema:'CCAI-route-footprint-v4-v1',dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',profile:'road-exclusion-v4',segments:[{from:1,to:2,wayId:3,lengthM:100,intervals:[[0,1]]}],uniqueM:100},evaluation={activationAuthorized:false,distanceKm:.1,footprint:f};
  async function seed(m){await m.presented({proposalId:'p1',evaluation,atMs:10,displayed:true});await m.choice({proposalId:'p1',kind:'SELECTED',atMs:11,explicit:true});await m.choice({proposalId:'p1',kind:'DISMISSED',atMs:12,explicit:true})}
  async function advance(m){await m.presented({proposalId:'p2',evaluation,atMs:13,displayed:true});await m.choice({proposalId:'p2',kind:'SELECTED',atMs:14,explicit:true});await m.choice({proposalId:'p1',kind:'SELECTED',atMs:15,explicit:true})}
  async function rows(name){const db=await request(indexedDB.open(name));try{return await new Promise((ok,no)=>{const tx=db.transaction(['footprints','proposals','events'],'readonly'),out=[];tx.oncomplete=()=>ok(out);tx.onabort=()=>no(tx.error);for(const n of ['footprints','proposals','events']){const rows=[],r=tx.objectStore(n).openCursor();out.push({name:n,rows});r.onsuccess=()=>{const c=r.result;if(c){rows.push([c.primaryKey,c.value]);c.continue()}}}})}finally{db.close()}}
  async function abortNext(name){const db=await request(indexedDB.open(name));try{return await new Promise((ok,no)=>{const tx=db.transaction('events','readwrite');const r=tx.objectStore('events').add({syntheticOnly:true});let key; r.onsuccess=()=>{key=r.result;tx.abort()};tx.onabort=()=>key?ok(key):no(tx.error);tx.oncomplete=()=>no(Error('abort not performed'))})}finally{db.close()}}
  async function deleteHigh(name){const db=await request(indexedDB.open(name));try{await new Promise((ok,no)=>{const tx=db.transaction('events','readwrite'),s=tx.objectStore('events');s.add({syntheticOnly:true},500);s.delete(500);tx.oncomplete=ok;tx.onabort=()=>no(tx.error)})}finally{db.close()}}
  async function collect(){const files=[];for await(const v of v3.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536}))files.push(v.file);return files}
  const mem=memory.routeChoiceMemoryV4(),ref=memory.routeChoiceMemoryV4({dbName:reference});await seed(mem);await seed(ref);
  const firstRows=await rows(source);ck(same(firstRows,await rows(reference)),'seed-exact');const abortKey=await abortNext(reference);ck(abortKey===4&&same(firstRows,await rows(reference)),'abort-no-write');mark('aborted-generator-allocation-rolled-back');
  const files=await collect(),before=await cryptoApi.fingerprint((await v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob);
  const q=await policy.assessSelectedArchiveAutoIncrement(files.slice().reverse(),pass,{explicit:true});ck(q.autoIncrementStores===1&&q.logicalAppendOrderQualified&&q.semanticMemoryReplayVerified&&!q.historicGeneratorPositionProven&&q.temporaryRemoved,'contiguous-preflight');mark('real-append-only-journal-qualified');
  await advance(ref);const expected=await rows(reference),keys=expected.find(s=>s.name==='events').rows.map(([k])=>k);ck(same(keys,[1,2,3,4,5,6]),'reference-append-order');await validation.validateV4DatabaseRows(source,expected);
  // R30A verified the reconstructed rows BEFORE this callback. We intentionally
  // append in the temporary branch, test behavior, then throw a sentinel so no
  // unchanged-copy proof is emitted and the temporary branch is removed.
  let branchPassed=false;
  try{await rehydrate.rehydrateFixtureVolumes(files,pass,{explicit:true,fixtureOnly:true,probe:async targets=>{
   const target=targets[source],m=memory.routeChoiceMemoryV4({dbName:target});ck(same(firstRows,await rows(target)),'branch-before');await advance(m);const actual=await rows(target);await validation.validateV4DatabaseRows(source,actual);
   ck(same(expected,actual),'branch-append-divergence');const s=await m.snapshot();ck(s.eventCount===6&&s.selected===2,'branch-state');branchPassed=true;throw Error('EXPECTED-CONTINUITY-PROBE-DONE')
  }})}catch(e){ck(e.message==='EXPECTED-CONTINUITY-PROBE-DONE','branch '+e.message)}
  ck(branchPassed&&(await indexedDB.databases()).every(d=>!d.name.includes('fixture-r30a-')&&!d.name.startsWith('cc-origin-r21q-r30a-')),'branch-clean');mark('restored-real-adapter-appends-in-order');
  ck(await cryptoApi.fingerprint((await v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob)===before,'source-exact');mark('source-unchanged-during-qualification');
  // Counterexample on the synthetic source only: a committed high-key add+delete
  // changes the generator without changing the saved rows. Before a new append
  // no read-only archive can distinguish this state from the ordinary one.
  await deleteHigh(source);const afterInvisible=await cryptoApi.fingerprint((await v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob);ck(afterInvisible===before&&same(firstRows,await rows(source)),'invisible-generator-change');mark('deleted-tail-not-observable-in-archive');
  await advance(mem);const gapped=await rows(source),gappedKeys=gapped.find(s=>s.name==='events').rows.map(([k])=>k);ck(same(gappedKeys,[1,2,3,501,502,503]),'gap-after-deleted-high');await validation.validateV4DatabaseRows(source,gapped);
  const gap=await policy.assessSelectedArchiveAutoIncrement(await collect(),pass,{explicit:true});ck(!gap.logicalAppendOrderQualified&&gap.stores[0].reason==='JOURNAL-SEQUENCE-NON-CONTIGUE'&&gap.semanticMemoryReplayVerified,'gap-review');mark('gapped-journal-explicit-review');
  // Unknown generator on a synthetic historical database must be review as well.
  const legacy=indexedDB.open('CycloCoach',1);legacy.onupgradeneeded=()=>{legacy.result.createObjectStore('rides',{autoIncrement:true}).add({synthetic:true});legacy.result.createObjectStore('settings')};(await request(legacy)).close();
  const unknown=await policy.assessSelectedArchiveAutoIncrement(await collect(),pass,{explicit:true});ck(unknown.autoIncrementStores===2&&!unknown.logicalAppendOrderQualified&&unknown.stores.some(s=>s.database==='CycloCoach'&&s.reason==='AUTO-INCREMENT-NON-QUALIFIE'),'unknown-review');mark('unknown-schema-explicit-review');
  const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');for await(const _ of dir.entries())throw Error('spool residue');mark('spool-clean');
  return {checks,normalKeys:keys,gappedKeys,normal:q,unknown,offline:!navigator.onLine,liveRestorePerformed:false,androidValidated:false,activationAuthorized:false};
 });
 if(!report.offline||report.liveRestorePerformed||report.activationAuthorized)throw Error('RESULT');
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
console.log(JSON.stringify({schema:'R30B-journal-continuity-v1',...report,temporaryProfileRemoved:true}));

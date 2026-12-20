// Reconstruct every inventoried database into test-only names, then remove them.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
import {makePackV4} from '../coach-route-choice/policy-v4/pack-v4.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),box=[48.98,.08,49.03,.13],nodes=[[49,.1],[49,.11],[49.01,.11],[49.01,.1]].map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:i===0?Object.fromEntries(Array.from({length:50},(_,j)=>['fixture'+j,'x'.repeat(1800)])): {}})),ways=nodes.map((n,i)=>({type:'way',id:i+10,nodes:[n.id,nodes[(i+1)%nodes.length].id],tags:{highway:'tertiary'}}));
const pack=await makePackV4({dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',boxes:[box],nodes,ways,relations:[]},box,{id:'zone',source:'synthetic only'});
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Synthetic rehydration fixture</title>');return}
 if(u.pathname==='/fixture.json'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(pack);return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,profile=await mkdtemp(path.join(tmpdir(),'r30a-chromium-'));let context,report;
try{
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});const page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{window.api={v1:await import('/origin-backup/snapshot-v1.mjs'),v2:await import('/origin-backup/snapshot-v2.mjs'),v3:await import('/origin-backup/snapshot-v3.mjs'),inventory1:await import('/origin-backup/inventory-v1.mjs'),inventory:await import('/origin-backup/inventory-v3.mjs'),rehydrate:await import('/origin-backup/rehydrate-fixture-v1.mjs'),codec:await import('/origin-backup/record-v3.mjs'),transport:await import('/coach-route-forecast/long-distance/backup-volumes-verified-v1.mjs'),cryptoApi:await import('/supplement/container.mjs'),map:await import('/coach-route-choice/policy-v4/map-catalog-v4.mjs'),memory:await import('/coach-route-choice/policy-v4/route-choice-memory-v4.mjs'),pack:await import('/coach-route-choice/policy-v4/pack-v4.mjs'),history:await import('/coach-route-choice/policy-v4/route-history-v4.mjs'),loops:await import('/coach-route-choice/policy-v4/loop-candidates-v4.mjs'),raw:await(await fetch('/fixture.json')).text()}});
 await context.setOffline(true);page.on('console',m=>{if(m.text().startsWith('fixture:'))console.log(m.text())});
 report=await page.evaluate(async()=>{
  const {v1,v2,v3,inventory1,inventory,rehydrate,codec,transport,cryptoApi,map,memory,pack,history,loops,raw}=window.api,pass='synthetic backup secret only',checks=[];
  const ck=(b,m)=>{if(!b)throw Error(m)},request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('blocked'))});
  const read=(db,store,fn)=>new Promise((ok,no)=>{const t=db.transaction(store,'readonly'),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)});
  const refuse=async(fn,label,expected)=>{try{await fn();throw Error('unexpected-success')}catch(e){ck(e.message!=='unexpected-success'&&(!expected||expected.test(e.message)),label+' '+e.message);checks.push(label);console.log('fixture: '+label+' '+e.message)}};
  const mark=x=>{checks.push(x);console.log('fixture: '+x)};
  async function collect(api){const files=[];for await(const v of api.exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144}))files.push(v.file);return files}
  // All legacy inventory stores exercised, with varied legal schema/values. These
  // are structural fixtures, not a claim that every legacy business schema is identical.
  for(const d of inventory1.DATABASES){
   const r=indexedDB.open(d.name,1);r.onupgradeneeded=()=>{
    for(const n of d.stores){
     if(d.name==='CycloCoach'&&n==='rides'){const s=r.result.createObjectStore(n,{keyPath:'id'});s.createIndex('byName','name',{unique:true});s.add({id:'ride',name:'fixture',bytes:new Uint8Array(90000).fill(17).buffer});continue}
     if(d.name==='CycloCoach'&&n==='settings'){const s=r.result.createObjectStore(n,{keyPath:['kind','name']});s.createIndex('byTag','tags',{multiEntry:true});s.add({kind:'local',name:'test',tags:['one','two'],enabled:true});continue}
     if(n==='events'||n==='journal'){const s=r.result.createObjectStore(n,{autoIncrement:true});s.add({kind:'fiction'},5);s.add({deleted:true},90);s.delete(90);continue}
     const s=r.result.createObjectStore(n);if(d.name==='CycloCoach-GPX-C41-parcours')s.add({file:new File(['<gpx/>'],'fixture.gpx',{type:'application/gpx+xml',lastModified:123})},['a',1]);else if(n!=='checkpoints')s.add({kind:'fixture',nested: new Map([['x',new Set([1,2])]])},['key',1])
    }
   };(await request(r)).close();
  }
  for(const [i,k] of inventory.LOCAL_KEYS.entries())if(i%2===0)localStorage.setItem(k,'fiction-'+i);
  const old=await collect(v1);
  const mc=map.mapCatalogV4(),meta=(await pack.verifyPackV4(raw)).meta,install=await mc.install(raw,{expectedSha:meta.sha256,explicit:true});
  const {graph}=await pack.rebuildV4FromPacks([raw]),h=await history.prepareRouteHistoryV4([raw]),route=loops.generateLoopsV4(graph,{root:1,minKm:2,maxKm:6,targetKm:4}).candidates[0],evalRoute=h.evaluateRoute(route),mem=memory.routeChoiceMemoryV4(),fit='f'.repeat(64);
  await mem.presented({proposalId:'fixture-proposal',evaluation:evalRoute,atMs:100,displayed:true});await mem.choice({proposalId:'fixture-proposal',kind:'SELECTED',atMs:101,explicit:true});
  h.addRide({id:fit,activityKind:'road',segments:[Array.from({length:41},(_,i)=>({lat:49,lon:.102+i*.0001,time:100+i}))]});
  await mem.associateFit({proposalId:'fixture-proposal',history:h,route,fitDigest:fit,atMs:102,explicit:true});
  const snapshot=await v3.captureSnapshot({explicit:true,idleConfirmed:true}),before=await cryptoApi.fingerprint(snapshot.blob),initial=(await indexedDB.databases()).map(x=>x.name).sort(),files2=await collect(v2),files3=await collect(v3);
  const run=(files,options={})=>rehydrate.rehydrateFixtureVolumes(files,pass,{explicit:true,fixtureOnly:true,...options}),sameNames=async()=>JSON.stringify((await indexedDB.databases()).map(x=>x.name).sort())===JSON.stringify(initial);
  let probeCount=0;
  async function probe(targets,{localFixture,format}){
   const withDb=async(name,fn)=>{const db=await request(indexedDB.open(name));try{return await fn(db)}finally{db.close()}};
   ck(Object.values(targets).every(n=>!initial.includes(n)), 'no-source-target');
   await withDb(targets.CycloCoach,async db=>{
    const row=await read(db,'rides',s=>s.index('byName').get('fixture'));ck(row.id==='ride'&&new Uint8Array(row.bytes).length===90000&&new Uint8Array(row.bytes).every(x=>x===17),'inline-fit-index');
    const key=await read(db,'settings',s=>s.index('byTag').getKey('two'));ck(JSON.stringify(key)===JSON.stringify(['local','test']),'compound-multientry');
   });
   await withDb(targets['CycloCoach-GPX-C41-parcours'],async db=>{const r=await read(db,'gpx',s=>s.get(['a',1]));ck(r.file.name==='fixture.gpx'&&r.file.lastModified===123&&await r.file.text()==='<gpx/>','gpx-file')});
   await withDb(localFixture,async db=>{for(const [i,k] of inventory.LOCAL_KEYS.entries()){const r=await read(db,'keys',s=>s.get(k));ck(r.present===(i%2===0)&&r.value===(i%2===0?'fiction-'+i:null),'local-key')}});
   if(format!=='CCAI-origin-snapshot-v1'){
    const c=map.mapCatalogV4({dbName:targets[inventory.MAP_DB]}),m=memory.routeChoiceMemoryV4({dbName:targets[inventory.MEMORY_DB]});
    ck((await c.readPack(install.revision,meta.id)).raw===raw,'real-map-adapter');const state=await m.snapshot(),cmp=await m.compare(evalRoute.footprint);ck(state.associated===1&&state.eventCount===3&&cmp.groups.presented.exactCoverageRepeats===1,'real-memory-adapter');
   }
   probeCount++
  }
  const a=await run(old.slice().reverse(),{probe});ck(a.databases===29&&a.exactPersistedReadback&&a.fixtureDatabasesRemoved&&await sameNames(),'v1-result');mark('v1-all-29-restored');
  const b=await run(files2.slice().reverse(),{probe});ck(b.databases===31&&b.exactPersistedReadback&&b.fixtureDatabasesRemoved&&await sameNames(),'v2-result');mark('v2-all-31-restored');
  const c=await run(files3.slice().reverse(),{probe});ck(c.databases===31&&c.rows===snapshot.manifest.rowCount&&c.indexes>=2&&c.autoIncrementStores>=1&&c.localKeys===5&&c.exactPersistedReadback&&c.fixtureDatabasesRemoved&&await sameNames()&&probeCount===3,'v3-result');mark('v3-all-31-restored');
  const ctl=new AbortController();await refuse(()=>run(files3,{signal:ctl.signal,progress:(n,t,k)=>{if(k==='rehydratation-fixture'&&n===1)ctl.abort()}}),'interruption-cleaned',/INTERROMPU/);ck(await sameNames(),'abort-residue');
  // Authenticate a deliberately inconsistent inline key, so schema reconstruction
  // must refuse even though archive authentication and the record codec pass.
  const chunks=[new TextEncoder().encode('CCAISNP3')],frame=blob=>{const h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(blob.size),true);chunks.push(h,blob)};
  frame(codec.encodeRecord(snapshot.manifest));
  await v3.parseSnapshot(snapshot.blob,{onRecord:(r,raw)=>{if(r.database==='CycloCoach'&&r.store==='rides')frame(codec.encodeRecord(['different-inline-key',r.value]));else frame(raw)}});
  const malformed=[];for await(const v of transport.createVerifiedBackupVolumes(new Blob(chunks),pass,pass,{explicit:true,volumeBytes:262144,beforeFinish:async()=>({schema:v3.SNAPSHOT_SCHEMA,rows:snapshot.manifest.rowCount,databases:31,sourceByteComparison:true,atomicAcrossDatabases:false})}))malformed.push(v.file);
  await refuse(()=>run(malformed),'inline-key-inconsistent-refused',/FIXTURE-CLE-INLINE/);ck(await sameNames(),'malformed-residue');
  // A probe that changes a reconstructed copy must not leave a valid proof.
  await refuse(()=>run(files3,{probe:async targets=>{const db=await request(indexedDB.open(targets.CycloCoach));try{await new Promise((ok,no)=>{const tx=db.transaction('rides','readwrite');tx.objectStore('rides').put({id:'ride',name:'fixture',bytes:new Uint8Array([9]).buffer});tx.oncomplete=ok;tx.onabort=()=>no(tx.error)})}finally{db.close()}}}),'post-probe-mutation-refused',/FIXTURE-RELECTURE/);ck(await sameNames(),'mutation-residue');
  ck(await cryptoApi.fingerprint((await v3.captureSnapshot({explicit:true,idleConfirmed:true})).blob)===before,'original-source-exact');mark('source-byte-identical');
  return {checks,legacy:a,extended:b,compact:c,probeCount,offline:!navigator.onLine,liveRestorePerformed:false,androidValidated:false,activationAuthorized:false};
 });
 if(!report.offline||report.liveRestorePerformed||report.activationAuthorized)throw Error('RESULT');
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
console.log(JSON.stringify({schema:'R30A-fixture-rehydration-v1',...report,temporaryProfileRemoved:true}));

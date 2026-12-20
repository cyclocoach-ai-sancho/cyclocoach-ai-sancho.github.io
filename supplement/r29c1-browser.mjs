import http from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,dirname,sep} from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),require=createRequire((process.env.CYCLOCOACH_PLAYWRIGHT??process.cwd())+'/package.json'),{chromium}=require('playwright');
const server=http.createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;if(path==='/fixture'){res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8"><title>R29C1 fixture</title>');return}
 const p=resolve(root,'.'+path);if(!p.startsWith(root+sep)||!p.endsWith('.mjs'))throw Error();res.setHeader('content-type','text/javascript');res.end(await readFile(p));
}catch{res.statusCode=404;res.end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const browser=await chromium.launch({headless:true,...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{}),args:['--no-sandbox']});
const context=await browser.newContext(),page=await context.newPage();let result;
try{
 page.on('console',m=>{if(m.text().startsWith('fixture:'))console.log(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/fixture');
 // Load local modules before forcing the network offline.
 await page.evaluate(async()=>{window.api={...await import('/origin-backup/inventory-v1.mjs'),...await import('/origin-backup/snapshot-v1.mjs'),...await import('/origin-backup/staging-v1.mjs')}});
 await context.setOffline(true);
 result=await page.evaluate(async()=>{
  const {DATABASES,LOCAL_KEYS,STAGING,inspectOrigin,captureSnapshot,exportOriginSnapshot,restoreOriginVolumes}=window.api;
  const ck=(b,m)=>{if(!b)throw Error(m)},pass='fixture phrase secret only',checks=[];
  const request=(r,label='request')=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(Error('IDB '+label+': '+r.error?.name+' '+r.error?.message));r.onblocked=()=>no(Error('IDB BLOCKED '+label))});
  const read=(db,store,fn)=>new Promise((ok,no)=>{const tx=db.transaction(store,'readonly'),r=fn(tx.objectStore(store));tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(Error('IDB READ '+store))});
  const push=checks.push.bind(checks);checks.push=(...a)=>{console.log('fixture: '+a.join(','));return push(...a)};
  async function create(n,stores){const r=indexedDB.open(n,1);r.onupgradeneeded=()=>{for(const name of stores){const inline=name==='rides'||name==='settings'||name==='gpx'||name==='sessions',s=r.result.createObjectStore(name,inline?{keyPath:'id'}:undefined);if(name==='rides')s.createIndex('byName','name');const v={id:'fixture',name:'fiction',nested:{n:7,enabled:false},bytes:new Uint8Array(name==='rides'?90000:7).fill(17).buffer,gpx:new Blob(['<gpx/>'],{type:'application/gpx+xml'})};if(inline)s.add(v);else s.add(v,'fixture')}};const db=await request(r);db.close()}
  async function remove(n){await request(indexedDB.deleteDatabase(n),'delete '+n)}
  async function candidates(){const d=await indexedDB.databases();if(!d.some(v=>v.name===STAGING))return [];const db=await request(indexedDB.open(STAGING));try{return await read(db,'candidates',s=>s.getAll())}finally{db.close()}}
  async function sourceBytes(){const db=await request(indexedDB.open('CycloCoach'));try{const r=await read(db,'rides',s=>s.get('fixture'));return new Uint8Array(r.bytes)[0]}finally{db.close()}}
  async function collect(options={}){const files=[];for await(const v of exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536,...options})){ck(v.proof.localReadbackVerified,'volume-readback');files.push(v.file);if(v.final)ck(v.proof.allGeneratedVolumesReadbackVerified,'closure')};return files}
  async function fails(work,tag){try{await work();throw Error('UNEXPECTED-SUCCESS-'+tag)}catch(e){ck(!String(e.message).startsWith('UNEXPECTED-SUCCESS'),tag);checks.push(tag)}}
  const before=await inspectOrigin({explicit:true});ck(before.databases.every(d=>d.version===null),'empty-inventory');checks.push('absence-without-create');
  for(const d of DATABASES)await create(d.name,d.stores);for(const key of LOCAL_KEYS)localStorage.setItem(key,JSON.stringify({fixture:key}));
  await create('other-app-db',['data']);
  const inv=await inspectOrigin({explicit:true});ck(inv.databases.every(d=>d.version===1)&&inv.localKeys.every(k=>k.present)&&inv.unknownDatabases.length===0,'inventory');checks.push('29-databases-5-keys');
  await create('cyclocoach-unknown-fixture-v99',['data']);
  await fails(()=>captureSnapshot({explicit:true,idleConfirmed:true}),'unknown-source-refused');await remove('cyclocoach-unknown-fixture-v99');
  await fails(()=>captureSnapshot({explicit:true}),'idle-consent-required');
  const first=await captureSnapshot({explicit:true,idleConfirmed:true});ck(first.manifest.databases.length===29&&first.manifest.rowCount===35,'source-count');
  const mutation=exportOriginSnapshot(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:65536});const initial=await mutation.next();ck(!initial.done&&!initial.value.final,'data-before-close');localStorage.setItem(LOCAL_KEYS[0],'changed');
  await fails(async()=>{for await(const _ of mutation){}},'source-change-no-closure');localStorage.setItem(LOCAL_KEYS[0],JSON.stringify({fixture:LOCAL_KEYS[0]}));
  const files=await collect();ck(files.length>=3,'multivolume');checks.push('all-volumes-readback');
  await fails(()=>restoreOriginVolumes(files,'wrong secret phrase',{explicit:true}),'wrong-password');ck((await candidates()).length===0,'wrong-password-no-stage');
  await fails(()=>restoreOriginVolumes(files.slice(0,-1),pass,{explicit:true}),'missing-closure');ck((await candidates()).length===0,'missing-closure-no-stage');
  const bad=files.slice();bad[0]=new Blob([bad[0].slice(0,bad[0].size-1),new Uint8Array([(new Uint8Array(await bad[0].slice(-1).arrayBuffer()))[0]^1])]);await fails(()=>restoreOriginVolumes(bad,pass,{explicit:true}),'tamper');ck((await candidates()).length===0,'tamper-no-stage');
  const controller=new AbortController();await fails(()=>restoreOriginVolumes(files,pass,{explicit:true,signal:controller.signal,progress:(n,t,phase)=>{if(phase==='restauration'&&n===1)controller.abort()}}),'cancel-staging');
  ck((await candidates()).length===1&&(await candidates())[0].status==='INCOMPLETE','incomplete-not-promoted');
  const proof=await restoreOriginVolumes(files,pass,{explicit:true});ck(proof.status==='VERIFIED'&&proof.verifiedAfterTemporaryRemoval===true&&proof.rows===first.manifest.rowCount&&proof.liveRestorePerformed===false&&await sourceBytes()===17,'readback');checks.push('restore-with-existing-data');
  // Simulate clearing the app databases. Never manipulate real user data: fresh isolated browser fixture.
  for(const d of DATABASES)await remove(d.name);for(const key of LOCAL_KEYS)localStorage.removeItem(key);
  const after=await restoreOriginVolumes(files,pass,{explicit:true});const inventory=await inspectOrigin({explicit:true});ck(inventory.databases.every(d=>d.version===null)&&inventory.localKeys.every(k=>!k.present)&&after.isolatedReadbackVerified&&after.id!==proof.id,'restore-after-purge');
  const db=await request(indexedDB.open(STAGING));try{const rows=await read(db,'rows',s=>s.getAll());const r=rows.find(x=>x.database==='CycloCoach'&&x.store==='rides');ck(r&&new Uint8Array(r.value.bytes).length===90000&&new Uint8Array(r.value.bytes).every(x=>x===17)&&await r.value.gpx.text()==='<gpx/>','binary-readback')}finally{db.close()}
  const states=(await candidates()).map(c=>c.status);ck(states.filter(s=>s==='VERIFIED').length===2&&states.filter(s=>s==='INCOMPLETE').length===1,'isolated-history');
  ck((await indexedDB.databases()).some(x=>x.name==='other-app-db'),'unrelated-not-touched');checks.push('restore-after-source-purge','original-binary-bytes','unrelated-db-untouched');
  return {checks,databases:29,localKeys:5,rows:first.manifest.rowCount,files:files.length,offline:!navigator.onLine,liveRestorePerformed:false,activationAuthorized:false};
 });
 assert.equal(result.offline,true);console.log(JSON.stringify(result));
}finally{await browser.close();await new Promise(ok=>server.close(ok))}

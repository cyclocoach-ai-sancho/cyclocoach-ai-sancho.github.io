// R30A — prove schema and row reconstruction in a temporary fixture namespace.
// This is NOT a live restore API. No caller-supplied target names, no source writes.
import * as v1 from './snapshot-v1.mjs';import * as v2 from './snapshot-v2.mjs';import * as v3 from './snapshot-v3.mjs';
import {encodeRecord as e1} from './record-v1.mjs';import {encodeRecord as e2} from './record-v2.mjs';import {encodeRecord as e3} from './record-v3.mjs';
import {MAP_DB,MEMORY_DB} from './inventory-v3.mjs';
import {withRestoreLease} from './recovery-lock-v1.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {sha} from '../supplement/container.mjs';
const formats=new Map([[v1.SNAPSHOT_SCHEMA,{snapshot:v1,encode:e1}],[v2.SNAPSHOT_SCHEMA,{snapshot:v2,encode:e2}],[v3.SNAPSHOT_SCHEMA,{snapshot:v3,encode:e3}]]);
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),enc=new TextEncoder();
const keyRange=globalThis.IDBKeyRange;
async function digest(blob,signal){
 let h=await sha(enc.encode(JSON.stringify(['R30A-fixture-record-v1',blob.size])));
 for(let p=0;p<blob.size;p+=4*1024**2){ck(active(signal),'INTERROMPU');h=await sha(enc.encode(JSON.stringify([h,await sha(await blob.slice(p,p+4*1024**2).arrayBuffer())])))}
 ck(active(signal),'INTERROMPU');return h
}
function freshName(d,ordinal,uuid){return d===MAP_DB||d===MEMORY_DB?d+'-fixture-r30a-'+uuid:'cc-origin-r21q-r30a-'+uuid+'-'+ordinal}
function createDb(idb,name,stores){
 return new Promise((ok,no)=>{
  const req=idb.open(name,1);let created=false,failed=false,problem=null;
  req.onupgradeneeded=e=>{
   if(failed||e.oldVersion!==0){req.transaction.abort();return}
   try{for(const s of stores){const store=req.result.createObjectStore(s.name,{keyPath:s.keyPath,autoIncrement:s.autoIncrement});for(const x of s.indexes)store.createIndex(x.name,x.keyPath,{unique:x.unique,multiEntry:x.multiEntry})}created=true}
   catch(e){problem=e;req.transaction.abort()}
  };
  req.onblocked=()=>{failed=true;no(Error('FIXTURE-OCCUPEE'))};req.onerror=()=>no(problem??Error('FIXTURE-CREATION'));
  req.onsuccess=()=>{const db=req.result;if(failed||!created){db.close();no(Error('FIXTURE-DEJA-PRESENTE'));return}db.onversionchange=()=>db.close();ok(db)}
 })
}
function openExisting(idb,name){
 return new Promise((ok,no)=>{const r=idb.open(name);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('FIXTURE-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('FIXTURE-OCCUPEE'))};r.onerror=()=>no(Error('FIXTURE-LECTURE'));
 r.onsuccess=()=>{const db=r.result;if(failed||db.version!==1){db.close();no(Error('FIXTURE-VERSION'));return}db.onversionchange=()=>db.close();ok(db)}})
}
function transaction(db,store,mode,fn){
 return new Promise((ok,no)=>{const tx=db.transaction(store,mode,{durability:mode==='readwrite'?'strict':'default'});let result,problem;
 tx.oncomplete=()=>ok(result);tx.onabort=()=>no(problem??tx.error??Error('FIXTURE-TRANSACTION'));
 try{const req=fn(tx.objectStore(store));req.onsuccess=()=>{result=req.result}}catch(e){problem=e;tx.abort()}
 })
}
function deleteDb(idb,name){return new Promise((ok,no)=>{const r=idb.deleteDatabase(name);r.onsuccess=()=>ok();r.onerror=()=>no(Error('FIXTURE-NETTOYAGE'));r.onblocked=()=>no(Error('FIXTURE-NETTOYAGE-OCCUPE'))})}
function layout(db,schema){
 ck(same([...db.objectStoreNames].sort(),schema.map(s=>s.name).sort()),'FIXTURE-STORES');
 if(!schema.length)return;
 const tx=db.transaction(schema.map(s=>s.name),'readonly');
 for(const s of schema){const st=tx.objectStore(s.name),indexes=[...st.indexNames].map(n=>{const x=st.index(n);return {name:n,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});
  ck(same(st.keyPath,s.keyPath)&&st.autoIncrement===s.autoIncrement&&same(indexes,s.indexes),'FIXTURE-SCHEMA')
 }
}
const metaStore={name:'keys',keyPath:null,autoIncrement:false,indexes:[]};
// A cursor result is copied before the transaction completes; return the key/value
// instead of retaining a cursor or materializing an entire store after reading.
function firstRow(db,store,after,hasAfter){
 return new Promise((ok,no)=>{const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).openCursor(hasAfter?keyRange.lowerBound(after,true):undefined);let value=null;tx.oncomplete=()=>ok(value);tx.onabort=()=>no(tx.error??Error('FIXTURE-LECTURE'));r.onsuccess=()=>{const c=r.result;if(c)value=[c.primaryKey,c.value]}});
}
export async function rehydrateFixtureVolumes(files,password,{explicit=false,fixtureOnly=false,idb=globalThis.indexedDB,storage,locks,signal,progress=()=>{},probe=async()=>{},beforeFixtureCreation=async()=>{}}={}){
 ck(explicit===true&&fixtureOnly===true&&active(signal),'CONSENTEMENT-FIXTURE');
 ck(typeof idb?.databases==='function'&&keyRange&&typeof probe==='function'&&typeof beforeFixtureCreation==='function','FIXTURE-INDISPONIBLE');
 return withRestoreLease(async()=>{
  const uuid=crypto.randomUUID(),created=[],targets=new Map(),expected=new Map();let localName,manifest,format,api,localDigest,result,problem,cleanupProblem;
  try{
   const ordered=await orderBackupVolumes(files,password,{explicit:true,signal,progress:(n,t)=>progress(n,t,'ordre-authentifie')});
   const staged=await withVolumeSpool(async spool=>{
    const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,onPart:(piece,header)=>spool.append(piece,header)});
    format=closing.meta?.schema;api=formats.get(format);ck(api,'ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE');
    const blob=await spool.finish(closing.totalBytes);manifest=await api.snapshot.parseSnapshot(blob,{signal,idb});
    const present=manifest.databases.filter(d=>d.version!==null);
    ck(closing.meta.rows===manifest.rowCount&&closing.meta.databases===present.length&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
    const existing=new Set((await idb.databases()).map(x=>x.name));
    const names=present.map((d,i)=>({d,name:freshName(d.name,i,uuid)}));localName=freshName('local','local',uuid);
    const allNames=[...names.map(x=>x.name),localName];ck(new Set(allNames).size===allNames.length&&allNames.every(n=>!existing.has(n)),'FIXTURE-DEJA-PRESENTE');
    // Optional fixture-journal hook: persist the exact planned temporary names
    // before creating any of them. Existing banks use the default no-op.
    await beforeFixtureCreation(Object.freeze(allNames.slice()));ck(active(signal),'INTERROMPU');
    for(const {d,name} of names){
     ck(active(signal),'INTERROMPU');const db=await createDb(idb,name,d.stores);created.push(name);targets.set(d.name,name);expected.set(d.name,new Map(d.stores.map(s=>[s.name,[]])));db.close();
    }
    const local=await createDb(idb,localName,[metaStore]);created.push(localName);try{for(const x of manifest.local)await transaction(local,'keys','readwrite',s=>s.add(x,x.key))}finally{local.close()}
    localDigest=await digest(api.encode(manifest.local),signal);
    // Re-parse authenticated records; IDB itself validates inline keys, index
    // uniqueness and schemas. No 'put' or replacement of an existing row.
    await api.snapshot.parseSnapshot(blob,{signal,idb,onRecord:async(r,raw)=>{
     ck(active(signal),'INTERROMPU');const d=manifest.databases.find(x=>x.name===r.database),s=d.stores.find(x=>x.name===r.store),db=await openExisting(idb,targets.get(d.name));
     try{const key=await transaction(db,s.name,'readwrite',st=>s.keyPath===null?st.add(r.value,r.key):st.add(r.value));ck(idb.cmp(key,r.key)===0,'FIXTURE-CLE-INLINE')}finally{db.close()}
     expected.get(d.name).get(s.name).push(await digest(raw,signal));progress(r.ordinal+1,manifest.rowCount,'rehydratation-fixture');
    }});
    return {parsed:true};
   },{explicit:true,signal,storage,locks});
   ck(staged.temporaryRemoved&&staged.result.parsed&&active(signal),'FIXTURE-SPOOL');
   async function verifyRehydrated(){
    let rows=0,stores=0,indexes=0,autoIncrementStores=0;
    for(const d of manifest.databases.filter(x=>x.version!==null)){
     ck(active(signal),'INTERROMPU');const db=await openExisting(idb,targets.get(d.name));
     try{layout(db,d.stores);
      for(const s of d.stores){stores++;indexes+=s.indexes.length;if(s.autoIncrement)autoIncrementStores++;const hashes=expected.get(d.name).get(s.name);ck(hashes.length===s.count,'FIXTURE-NOMBRE');let prev,hasPrev=false;
       for(const hash of hashes){const row=await firstRow(db,s.name,prev,hasPrev);ck(row&&await digest(api.encode(row),signal)===hash,'FIXTURE-RELECTURE');prev=row[0];hasPrev=true;progress(++rows,manifest.rowCount,'relecture-fixture')}
       ck(await firstRow(db,s.name,prev,hasPrev)===null,'FIXTURE-LIGNE-SUPPLEMENTAIRE')
      }
     }finally{db.close()}
    }
    const local=await openExisting(idb,localName);try{layout(local,[metaStore]);const vals=[];for(const x of manifest.local)vals.push(await transaction(local,'keys','readonly',s=>s.get(x.key)));ck(await transaction(local,'keys','readonly',s=>s.count())===manifest.local.length&&await digest(api.encode(vals),signal)===localDigest,'FIXTURE-LOCAL')}finally{local.close()}
    ck(active(signal)&&rows===manifest.rowCount,'FIXTURE-NOMBRE');return {rows,stores,indexes,autoIncrementStores}
   }
   const counts=await verifyRehydrated();
   // Only the test harness receives target names. No mapping is published as an
   // operational selection. Re-read after the probe to reject accidental writes.
   await probe(Object.freeze(Object.fromEntries(targets)),{localFixture:localName,format});
   const again=await verifyRehydrated();ck(same(counts,again),'FIXTURE-RELECTURE');
   result={format,databases:targets.size,localKeys:manifest.local.length,...counts,exactPersistedReadback:true,temporaryRemoved:true,autoIncrementGeneratorPositionProven:false,liveRestorePerformed:false,activationAuthorized:false,navigationAuthorized:false};
  }catch(e){problem=e}
  // Always remove only the names actually created by this invocation.
  for(const name of created.slice().reverse())try{await deleteDb(idb,name)}catch(e){cleanupProblem=e}
  try{const names=new Set((await idb.databases()).map(x=>x.name));ck(created.every(n=>!names.has(n)),'FIXTURE-RESIDUELLE')}catch(e){cleanupProblem=e}
  if(cleanupProblem)throw Error('FIXTURE-NETTOYAGE',{cause:cleanupProblem});
  if(problem)throw problem;ck(active(signal)&&result,'INTERROMPU');return {...result,fixtureDatabasesRemoved:true};
 },{locks,signal})
}

// TEST HARNESS ONLY: proof on a disposable loopback browser profile, not a
// production restore module. Do not import into an application page.
import {prepareEmptyOriginRestore,inspectEmptyRecoveryTarget,recoverySnapshotDigest} from '../origin-backup/empty-origin-preflight-v1.mjs';
import {rehydrateFixtureVolumes} from '../origin-backup/rehydrate-fixture-v1.mjs';
import * as v1 from '../origin-backup/snapshot-v1.mjs';import * as v2 from '../origin-backup/snapshot-v2.mjs';import * as v3 from '../origin-backup/snapshot-v3.mjs';
import {DATABASES,LOCAL_KEYS} from '../origin-backup/inventory-v3.mjs';
const formats=new Map([v1,v2,v3].map(v=>[v.SNAPSHOT_SCHEMA,v])),allowed=new Set(DATABASES.map(d=>d.name)),ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
const read=(db,stores,fn)=>new Promise((ok,no)=>{const t=db.transaction(stores,'readonly'),r=fn(t);t.oncomplete=()=>ok(r());t.onabort=()=>no(t.error??Error('FIXTURE-LECTURE'))});
function openExisting(name){return new Promise((ok,no)=>{const r=indexedDB.open(name);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('FIXTURE-ABSENTE'))};r.onblocked=()=>{failed=true;no(Error('FIXTURE-OCCUPEE'))};r.onerror=()=>no(Error('FIXTURE-LECTURE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==1){db.close();no(Error('FIXTURE-VERSION'));return}db.onversionchange=()=>db.close();ok(db)}})}
function destination(name,stores){return new Promise((ok,no)=>{ck(allowed.has(name),'CIBLE-NON-RECENSEE');const r=indexedDB.open(name,1);let created=false,failed=false,problem=null;
 r.onupgradeneeded=e=>{if(failed||e.oldVersion!==0){r.transaction.abort();return}try{for(const s of stores){const o=r.result.createObjectStore(s.name,{keyPath:s.keyPath,autoIncrement:s.autoIncrement});for(const x of s.indexes)o.createIndex(x.name,x.keyPath,{unique:x.unique,multiEntry:x.multiEntry})}created=true}catch(e){problem=e;r.transaction.abort()}};
 r.onblocked=()=>{failed=true;no(Error('CIBLE-OCCUPEE'))};r.onerror=()=>no(problem??Error('CIBLE-CREATION'));r.onsuccess=()=>{const db=r.result;if(failed||!created){db.close();no(Error('CIBLE-EXISTANTE'));return}db.onversionchange=()=>db.close();ok(db)}
})}
function insert(db,store,key,value,keyPath){return new Promise((ok,no)=>{const tx=db.transaction(store,'readwrite',{durability:'strict'}),o=tx.objectStore(store);let saved;tx.oncomplete=()=>{try{ck(indexedDB.cmp(saved,key)===0,'CIBLE-CLE');ok()}catch(e){no(e)}};tx.onabort=()=>no(tx.error??Error('CIBLE-TRANSACTION'));const r=keyPath===null?o.add(value,key):o.add(value);r.onsuccess=()=>{saved=r.result}})}
const remove=name=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=ok;r.onerror=()=>no(Error('CIBLE-NETTOYAGE'));r.onblocked=()=>no(Error('CIBLE-NETTOYAGE-OCCUPE'))});
async function readSchemaAndRows(db){
 const names=[...db.objectStoreNames];return read(db,names,tx=>{const result=[];for(const name of names){const s=tx.objectStore(name),rows=[],indexes=[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});result.push({name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes,rows});const cursor=s.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){rows.push([c.primaryKey,c.value]);c.continue()}}}return ()=>result})
}
export async function materializeEmptyLoopbackFixture(files,password,{explicit=false,fixtureOnly=false,exclusiveFixtureConfirmed=false,signal,progress=()=>{},beforeFixtureCreation=async()=>{},beforeTargetCreation=async()=>{},beforeLocalWrite=async()=>{}}={}){
 ck(explicit===true&&fixtureOnly===true&&exclusiveFixtureConfirmed===true&&globalThis.location?.protocol==='http:'&&globalThis.location?.hostname==='127.0.0.1'&&active(signal),'FIXTURE-LOOPBACK-REQUIS');
 const before=await prepareEmptyOriginRestore(files,password,{explicit:true,signal,progress});ck(before.eligibleForEmptyTargetTest,'GENERATEUR-A-QUALIFIER');
 const created=[],keysWritten=[];let result,problem,cleanupError;
 try{
  const verified=await rehydrateFixtureVolumes(files,password,{explicit:true,fixtureOnly:true,signal,progress,beforeFixtureCreation,probe:async(targets,{localFixture,format})=>{
   ck(format===before.format&&(await inspectEmptyRecoveryTarget({explicit:true,signal})).empty,'CIBLE-MODIFIEE');
   for(const [name,fixture] of Object.entries(targets)){
    ck(active(signal),'INTERROMPU');const original=await openExisting(fixture);let stores;
    try{stores=await readSchemaAndRows(original)}finally{original.close()}
    ck(!(await indexedDB.databases()).some(x=>x.name===name),'CIBLE-EXISTANTE');await beforeTargetCreation(name);ck(active(signal)&&!(await indexedDB.databases()).some(x=>x.name===name),'CIBLE-EXISTANTE');
    const db=await destination(name,stores);created.push(name);try{for(const s of stores)for(const [key,value] of s.rows){ck(active(signal),'INTERROMPU');await insert(db,s.name,key,value,s.keyPath)}}finally{db.close()}
    progress(created.length,before.databases,'materialisation-fixture');
   }
   const local=await openExisting(localFixture);try{const entries=await read(local,['keys'],tx=>{const r=tx.objectStore('keys').getAll();return ()=>r.result});for(const x of entries){ck(LOCAL_KEYS.includes(x.key)&&localStorage.getItem(x.key)===null&&active(signal),'CIBLE-LOCAL-MODIFIEE');if(x.present){await beforeLocalWrite(x.key,x.value);ck(localStorage.getItem(x.key)===null&&active(signal),'CIBLE-LOCAL-MODIFIEE');localStorage.setItem(x.key,x.value);keysWritten.push({key:x.key,value:x.value})}}}finally{local.close()}
   const version=formats.get(format);ck(version,'ARCHIVE-FORMAT');const captured=await version.captureSnapshot({explicit:true,idleConfirmed:true,signal});
   ck(await recoverySnapshotDigest(captured.blob,signal)===before.snapshotDigest,'CIBLE-COMPARAISON');
  }});
  ck(verified.fixtureDatabasesRemoved&&created.length===before.databases&&keysWritten.length===before.localKeysPresent,'CIBLE-NOMBRE');
  const captured=await formats.get(before.format).captureSnapshot({explicit:true,idleConfirmed:true,signal});ck(await recoverySnapshotDigest(captured.blob,signal)===before.snapshotDigest,'CIBLE-APRES-NETTOYAGE');
  ck(active(signal),'INTERROMPU');result={format:before.format,databases:created.length,rows:before.rows,localKeysWritten:keysWritten.length,exactTargetSnapshot:true,temporaryRemoved:true,syntheticOperationalNamesRestored:true,realUserDataRestored:false,operationalRestoreAuthorized:false,activationAuthorized:false,navigationAuthorized:false};
 }catch(e){problem=e}
 if(problem){
  // Roll back only artifacts created by the current invocation in this disposable
  // profile. Do not promise crash rollback or cross-database atomicity.
  for(const x of keysWritten)try{ck(localStorage.getItem(x.key)===x.value,'CIBLE-LOCAL-CONFLIT');localStorage.removeItem(x.key)}catch(e){cleanupError=e}
  for(const n of created.slice().reverse())try{await remove(n)}catch(e){cleanupError=e}
  if(cleanupError)throw Error('CIBLE-NETTOYAGE',{cause:cleanupError});throw problem
 }
 return result;
}

// Restore into independent candidates only; never opens source DB for writing, never switches app.
import {STAGING} from './inventory-v1.mjs';
import {parseSnapshot,SNAPSHOT_SCHEMA} from './snapshot-v1.mjs';
import {encodeRecord} from './record-v1.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
function open(idb){return new Promise((ok,no)=>{const r=idb.open(STAGING,1);let failed=false;r.onupgradeneeded=()=>{r.result.createObjectStore('candidates');r.result.createObjectStore('rows')};r.onblocked=()=>{failed=true;no(Error('RESTAURATION-OCCUPEE'))};r.onerror=()=>no(Error('RESTAURATION-BASE'));r.onsuccess=()=>{const db=r.result;if(failed||[...db.objectStoreNames].join(',')!=='candidates,rows'){db.close();no(Error('RESTAURATION-SCHEMA'));return}db.onversionchange=()=>db.close();ok(db)}})}
function op(db,name,mode,fn){return new Promise((ok,no)=>{const tx=db.transaction(name,mode),s=tx.objectStore(name),r=fn(s);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(Error('RESTAURATION-TRANSACTION'))})}
const get=(db,store,key)=>op(db,store,'readonly',s=>s.get(key));
const add=(db,store,key,val)=>op(db,store,'readwrite',s=>s.add(val,key));
async function complete(db,id,manifest){
 return new Promise((ok,no)=>{const tx=db.transaction('candidates','readwrite'),s=tx.objectStore('candidates'),r=s.get(id);r.onsuccess=()=>{if(r.result?.status!=='INCOMPLETE'){tx.abort();return}s.put({schema:SNAPSHOT_SCHEMA,status:'VERIFIED',manifest,activationAuthorized:false,liveRestorePerformed:false},id)};tx.oncomplete=ok;tx.onabort=()=>no(Error('RESTAURATION-CONFLIT'))});
}
// Called only with authenticated full disk spool. First validate entire structure before any stage.
async function stageVerifiedSnapshot(blob,closing,{explicit=false,idb=globalThis.indexedDB,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const manifest=await parseSnapshot(blob,{signal,idb});
 ck(closing?.schema===SNAPSHOT_SCHEMA&&closing.rows===manifest.rowCount&&closing.databases===manifest.databases.filter(d=>d.version!==null).length&&closing.sourceByteComparison===true&&closing.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
 ck(active(signal),'INTERROMPU');const db=await open(idb),id=crypto.randomUUID();
 try{
  await add(db,'candidates',id,{schema:SNAPSHOT_SCHEMA,status:'INCOMPLETE',manifest,activationAuthorized:false,liveRestorePerformed:false});
  await parseSnapshot(blob,{signal,idb,onRecord:async r=>{ck(active(signal),'INTERROMPU');await add(db,'rows',[id,r.ordinal],r);progress(r.ordinal+1,manifest.rowCount,'restauration')}});
  const candidate=await get(db,'candidates',id);ck(candidate?.status==='INCOMPLETE','RESTAURATION-CONFLIT');
  await assertExactBlob(encodeRecord(manifest),encodeRecord(candidate.manifest),{active:()=>active(signal)});
  await parseSnapshot(blob,{signal,idb,onRecord:async(r,raw)=>{const saved=await get(db,'rows',[id,r.ordinal]);ck(saved?.database===r.database&&saved.store===r.store&&saved.ordinal===r.ordinal,'RESTAURATION-LIGNE');await assertExactBlob(raw,encodeRecord([saved.key,saved.value]),{active:()=>active(signal)});progress(r.ordinal+1,manifest.rowCount,'relecture')}});
  ck(active(signal),'INTERROMPU');await complete(db,id,manifest);
  const proof=await get(db,'candidates',id);ck(proof?.status==='VERIFIED','RESTAURATION-CLOTURE');
  return {id,status:'VERIFIED',rows:manifest.rowCount,databases:closing.databases,isolatedReadbackVerified:true,liveRestorePerformed:false,activationAuthorized:false,navigationAuthorized:false};
 }finally{db.close()}
}
export async function restoreOriginVolumes(files,password,options={}){
 ck(options.explicit===true&&active(options.signal),'CONSENTEMENT');
 return withVolumeSpool(async spool=>{
  const closing=await readBackupVolumes(files,password,{explicit:true,signal:options.signal,progress:options.progress,onPart:(piece,header)=>spool.append(piece,header)});
  const blob=await spool.finish(closing.totalBytes);return stageVerifiedSnapshot(blob,closing.meta,options);
 },options);
}

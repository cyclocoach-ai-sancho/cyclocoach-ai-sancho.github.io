// Restore into independent candidates only; never opens source DB for writing, never switches app.
import {withRestoreLease} from './recovery-lock-v1.mjs';
import {STAGING} from './inventory-v3.mjs';
import {parseSnapshot,SNAPSHOT_SCHEMA,tagged} from './snapshot-v3-readable-v1.mjs';
import {encodeRecord} from './record-v3.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {sha} from '../supplement/container.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
function open(idb){return new Promise((ok,no)=>{const r=idb.open(STAGING,1);let failed=false;r.onupgradeneeded=()=>{r.result.createObjectStore('candidates');r.result.createObjectStore('rows')};r.onblocked=()=>{failed=true;no(Error('RESTAURATION-OCCUPEE'))};r.onerror=()=>no(Error('RESTAURATION-BASE'));r.onsuccess=()=>{const db=r.result;if(failed||[...db.objectStoreNames].join(',')!=='candidates,rows'){db.close();no(Error('RESTAURATION-SCHEMA'));return}db.onversionchange=()=>db.close();ok(db)}})}
function op(db,name,mode,fn){return new Promise((ok,no)=>{const tx=db.transaction(name,mode,{durability:mode==='readwrite'?'strict':'default'}),s=tx.objectStore(name),r=fn(s);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(Error('RESTAURATION-TRANSACTION-'+String(tx.error?.name??r.error?.name??'ABORT').toUpperCase()))})}
const get=(db,store,key)=>op(db,store,'readonly',s=>s.get(key));
const add=(db,store,key,val)=>op(db,store,'readwrite',s=>s.add(val,key));
async function complete(db,id,manifest){
 return new Promise((ok,no)=>{const tx=db.transaction('candidates','readwrite',{durability:'strict'}),s=tx.objectStore('candidates'),r=s.get(id);r.onsuccess=()=>{if(r.result?.status!=='INCOMPLETE'){tx.abort();return}s.put({schema:SNAPSHOT_SCHEMA,status:'VERIFIED',manifest,activationAuthorized:false,liveRestorePerformed:false},id)};tx.oncomplete=ok;tx.onabort=()=>no(Error('RESTAURATION-CONFLIT'))});
}
// A compact local reread proof, independent of temporary OPFS file references.
async function digest(blob,signal){
 const enc=new TextEncoder();let state=await sha(enc.encode(JSON.stringify(['R29W-record-v3',blob.size])));
 for(let offset=0;offset<blob.size;offset+=4*1024**2){ck(active(signal),'INTERROMPU');state=await sha(enc.encode(JSON.stringify([state,await sha(await blob.slice(offset,offset+4*1024**2).arrayBuffer())])))}
 ck(active(signal),'INTERROMPU');return state;
}
// Called only with authenticated full disk spool. First validate entire structure before any stage.
async function stageVerifiedSnapshot(blob,closing,{explicit=false,idb=globalThis.indexedDB,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const manifest=await parseSnapshot(blob,{signal,idb,binaryMode:'view',onRecord:r=>progress(r.ordinal+1,closing.rows,'prevalidation')});
 ck(closing?.schema===SNAPSHOT_SCHEMA&&closing.rows===manifest.rowCount&&closing.databases===manifest.databases.filter(d=>d.version!==null).length&&closing.sourceByteComparison===true&&closing.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
 ck(active(signal),'INTERROMPU');const db=await open(idb),id=crypto.randomUUID(),expected=[];
 try{
  await add(db,'candidates',id,{schema:SNAPSHOT_SCHEMA,status:'INCOMPLETE',manifest,activationAuthorized:false,liveRestorePerformed:false});
  // Materialize each binary only once, then immediately reread that persisted record.
  await parseSnapshot(blob,{signal,idb,binaryMode:'copy',onRecord:async(r,raw)=>{
   ck(active(signal),'INTERROMPU');progress(r.ordinal+1,manifest.rowCount,'ecriture');
   try{await add(db,'rows',[id,r.ordinal],r)}catch(e){throw tagged(e,'IDB-ECRITURE',r.ordinal+1)}
   let saved;try{saved=await get(db,'rows',[id,r.ordinal])}catch(e){throw tagged(e,'IDB-LECTURE',r.ordinal+1)}
   ck(saved?.database===r.database&&saved.store===r.store&&saved.ordinal===r.ordinal,'RESTAURATION-LIGNE');
   await assertExactBlob(raw,encodeRecord([saved.key,saved.value]),{active:()=>active(signal)});
   expected.push({database:r.database,store:r.store,hash:await digest(raw,signal)});
   progress(r.ordinal+1,manifest.rowCount,'relecture-immediate');
  }});
  const candidate=await get(db,'candidates',id);ck(candidate?.status==='INCOMPLETE','RESTAURATION-CONFLIT');
  await assertExactBlob(encodeRecord(manifest),encodeRecord(candidate.manifest),{active:()=>active(signal)});
  ck(active(signal),'INTERROMPU');return {id,manifest,expected,databases:closing.databases};
 }finally{db.close()}
}
// Only after the spool has been deleted: re-open the persistent candidate, read all stored
// bytes again, then mark verified. No stage can depend on a vanished backing file.
async function finalize(staged,{idb=globalThis.indexedDB,signal,progress=()=>{}}={}){
 const {id,manifest,expected,databases}=staged,db=await open(idb);
 try{
  ck(active(signal)&&expected.length===manifest.rowCount,'RESTAURATION-INCOMPLETE');
  const candidate=await get(db,'candidates',id);ck(candidate?.status==='INCOMPLETE','RESTAURATION-CONFLIT');
  await assertExactBlob(encodeRecord(manifest),encodeRecord(candidate.manifest),{active:()=>active(signal)});
  for(let i=0;i<expected.length;i++){
   let saved;try{saved=await get(db,'rows',[id,i])}catch(e){throw tagged(e,'IDB-APRES-NETTOYAGE',i+1)}const e=expected[i];ck(saved?.database===e.database&&saved.store===e.store&&saved.ordinal===i,'RESTAURATION-LIGNE');
   try{ck(await digest(encodeRecord([saved.key,saved.value]),signal)===e.hash,'RESTAURATION-APRES-NETTOYAGE')}catch(e){throw tagged(e,'RELECTURE-PERSISTANTE',i+1)};progress(i+1,expected.length,'relecture-persistante');
  }
  ck(active(signal),'INTERROMPU');await complete(db,id,manifest);
  const proof=await get(db,'candidates',id);ck(proof?.status==='VERIFIED','RESTAURATION-CLOTURE');
  return {id,status:'VERIFIED',rows:manifest.rowCount,databases,isolatedReadbackVerified:true,temporaryRemoved:true,verifiedAfterTemporaryRemoval:true,liveRestorePerformed:false,activationAuthorized:false,navigationAuthorized:false};
 }finally{db.close()}
}
export async function restoreOriginVolumes(files,password,options={}){
 ck(options.explicit===true&&active(options.signal),'CONSENTEMENT');
 return withRestoreLease(async()=>{
  const staged=await withVolumeSpool(async spool=>{
   const closing=await readBackupVolumes(files,password,{explicit:true,signal:options.signal,progress:options.progress,onPart:(piece,header)=>spool.append(piece,header)});
   const blob=await spool.finish(closing.totalBytes);return stageVerifiedSnapshot(blob,closing.meta,options);
  },options);
  ck(staged.temporaryRemoved===true,'RESTAURATION-NETTOYAGE');
  const proof=await finalize(staged.result,options);
  return {...proof,abandonedTemporaryFilesRemoved:staged.abandonedRemoved};
 },options);
}

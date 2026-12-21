// Loopback-only: export and verify domain-separated field data; never open a
// production database for writing, never expose an operational V6 file.
import {assertFieldScope} from '../r32af/field-scope.mjs';
import {createFieldNamespace} from '../r32af/field-namespace.mjs';
import {acquireRecorderLease} from '../r32t/browser-observations.mjs';
import {captureSnapshot,parseSnapshot} from '../../origin-backup/snapshot-v6.mjs';
import {createVerifiedBackupVolumes} from '../../coach-route-forecast/long-distance/backup-volumes-verified-v1.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {confirmSecret,assertExactBlob} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {withVolumeSpool} from '../../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {withRestoreLease} from '../../origin-backup/recovery-lock-v1.mjs';
import {encodeRecord} from '../../origin-backup/record-v3.mjs';
import {fingerprint,sha} from '../../supplement/container.mjs';
import {FIELD_COPY_DB,partitionFieldInventory} from './field-inventory.mjs';
import {FIELD_ARCHIVE_SCHEMA,FIELD_RECEIPT_SCHEMA,FIELD_PURPOSE,validateFieldManifest,makeFieldClosing,validateFieldClosing,wrapFieldPayload,unwrapFieldPayload,validateFieldReceipt} from './field-archive-format.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>!s?.aborted;
const flags=()=>({format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,operationalAdmissionAuthorized:false,liveRestorePerformed:false,activationAuthorized:false,navigationAuthorized:false,publicAccessAuthorized:false});
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('TERRAIN-COPIE-LECTURE'));r.onblocked=()=>no(Error('TERRAIN-COPIE-OCCUPEE'))});
function complete(t){return new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no(t.error??Error('TERRAIN-COPIE-TRANSACTION'));t.onerror=()=>{}})}
async function operation(db,name,mode,fn){
 const t=mode==='readwrite'?db.transaction(name,mode,{durability:'strict'}):db.transaction(name,mode),done=complete(t);done.catch(()=>{});
 try{const r=await fn(t.objectStore(name));await done;return r}catch(e){try{t.abort()}catch{}await done.catch(()=>{});throw e}
}
async function rowDigest(blob,ok){
 const enc=new TextEncoder();let h=await sha(enc.encode(JSON.stringify(['R32AG-field-row-v1',blob.size])));
 for(let p=0;p<blob.size;p+=4*1024**2){ck(ok(),'INTERROMPU');h=await sha(enc.encode(JSON.stringify([h,await sha(await blob.slice(p,p+4*1024**2).arrayBuffer())])))}
 ck(ok(),'INTERROMPU');return h
}
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
export function createFieldArchiveBank({explicit=false,idb=globalThis.indexedDB,storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks,visible=()=>!globalThis.document?.hidden}={}){
 assertFieldScope();ck(explicit===true&&typeof visible==='function','CONSENTEMENT');
 const ns=createFieldNamespace({explicit:true,idb,storage,locks});
 function guard(o){assertFieldScope();ck(o?.explicit===true&&o?.atRest===true&&visible()&&active(o.signal),'ACTION-A-L-ARRET')}
 async function openCopy(create=false){
  assertFieldScope();const list=await idb.databases();partitionFieldInventory(list,[]);if(!list.some(d=>d.name===FIELD_COPY_DB)&&!create)return null;
  let absent=false;const r=idb.open(FIELD_COPY_DB,1);r.onupgradeneeded=()=>{if(!create||r.result.objectStoreNames.length){absent=true;r.transaction.abort();return}r.result.createObjectStore('candidates');r.result.createObjectStore('rows')};
  const db=await req(r).catch(e=>{if(absent)throw Error('TERRAIN-COPIE-ABSENTE');throw e});
  try{ck(db.version===1&&JSON.stringify([...db.objectStoreNames])==='["candidates","rows"]','TERRAIN-COPIE-SCHEMA');const t=db.transaction(['candidates','rows']);for(const n of ['candidates','rows']){const s=t.objectStore(n);ck(s.keyPath===null&&!s.autoIncrement&&s.indexNames.length===0,'TERRAIN-COPIE-SCHEMA')}db.onversionchange=()=>db.close();return db}catch(e){db.close();throw e}
 }
 async function captured(signal){
  const c=await captureSnapshot({explicit:true,idleConfirmed:true,idb:ns.idb,storage:ns.settings,signal});validateFieldManifest(c.manifest);return c
 }
 async function* exportArchive(password,confirmation,o={}){
  guard(o);ck(o.idleConfirmed===true,'CONSENTEMENT-ARRET-AUTRES-ONGLETS');confirmSecret(password,confirmation);const release=await acquireRecorderLease(locks);
  try{
   guard(o);const first=await captured(o.signal),payload=wrapFieldPayload(first.blob),meta=makeFieldClosing(first.manifest);
   const recheck=async()=>{guard(o);await assertExactBlob(first.blob,(await captured(o.signal)).blob,{active:()=>active(o.signal)&&visible()})};
   const iterator=createVerifiedBackupVolumes(payload,password,confirmation,{explicit:true,signal:o.signal,volumeBytes:o.volumeBytes,progress:o.progress,beforeFinish:async()=>{await recheck();return meta},confirmFinish:recheck});
   let n=0,closing=null;
   try{for await(const v of iterator){guard(o);ck(!closing&&v.index===n&&v.proof.localReadbackVerified===true,'TERRAIN-VOLUME-RELECTURE');
    const named={...v,name:v.name.replace('CycloCoach-vol-','CycloCoach-TERRAIN-').replace(/\.ccav$/,'.ccft')};
    if(v.final){ck(n>0&&v.proof.allGeneratedVolumesReadbackVerified===true,'TERRAIN-VOLUME-CLOTURE');closing=named;continue}
    n++;yield {...named,receipt:null,...flags(),downloadVerified:false}
   }
   ck(closing,'TERRAIN-VOLUME-CLOTURE');const receipt=Object.freeze(validateFieldReceipt({schema:FIELD_RECEIPT_SCHEMA,format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,volumeCount:n,closingFingerprint:await fingerprint(closing.file,()=>active(o.signal)&&visible())}));
   guard(o);yield {...closing,receipt,...flags(),downloadVerified:false};
   }finally{await iterator.return()}
  }finally{release()}
 }
 // The caller never receives a plain V6 Blob or inner archive. The private
 // spool is held only until the callback has consumed the authenticated stream.
 async function receive(files,password,o,work){
  guard(o);const receipt=o.receipt==null?null:Object.freeze({...validateFieldReceipt(o.receipt)}),ordered=await orderBackupVolumes(files,password,{explicit:true,signal:o.signal});
  const result=await withVolumeSpool(async spool=>{
   const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal:o.signal,onPart:(piece,h)=>spool.append(piece,h)});
   validateFieldClosing(closing.meta);const closingFingerprint=await fingerprint(ordered.files.at(-1),()=>active(o.signal)&&visible());
   if(receipt)ck(receipt.volumeCount===closing.volumeCount&&receipt.closingFingerprint===closingFingerprint,'TERRAIN-RECU-DIFFERENT');
   const blob=await unwrapFieldPayload(await spool.finish(closing.totalBytes));
   const manifest=await parseSnapshot(blob,{signal:o.signal,idb:ns.idb,binaryMode:'view',onManifest:validateFieldManifest});validateFieldClosing(closing.meta,manifest);guard(o);
   const proof=await work({blob,manifest,closingFingerprint,volumeCount:closing.volumeCount});guard(o);
   return {...proof,rows:manifest.rowCount,databases:closing.meta.databases,volumeCount:closing.volumeCount,closingFingerprint,exactGeneratedSetVerified:receipt!==null}
  },{explicit:true,signal:o.signal,storage:ns.storage,locks:ns.backupLocks});
  guard(o);ck(result.temporaryRemoved===true,'TERRAIN-ARCHIVE-NETTOYAGE');return {...result.result,temporaryRemoved:true,...flags()}
 }
 async function verify(files,password,o={}){
  guard(o);const release=await acquireRecorderLease(locks);
  try{return await receive(files,password,o,()=>({selectedFilesVerified:true,candidateCreated:false,storageLocationVerified:false,externalBackupVerified:false}))}finally{release()}
 }
 const same=(a,b)=>assertExactBlob(encodeRecord(a),encodeRecord(b));
 function candidate(c){ck(c&&Object.keys(c).sort().join('|')==='closingFingerprint|manifest|purpose|schema|status|volumeCount'&&c.schema===FIELD_ARCHIVE_SCHEMA&&c.purpose===FIELD_PURPOSE&&['INCOMPLETE','VERIFIED'].includes(c.status)&&typeof c.closingFingerprint==='string'&&/^[a-f0-9]{64}$/.test(c.closingFingerprint)&&Number.isSafeInteger(c.volumeCount)&&c.volumeCount>0,'TERRAIN-COPIE-DOMAINE');validateFieldManifest(c.manifest);return c}
 async function stage({blob,manifest,closingFingerprint,volumeCount},o){
  guard(o);const db=await openCopy(true),id=crypto.randomUUID(),expected=[];
  const base={schema:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,status:'INCOMPLETE',manifest,closingFingerprint,volumeCount};
  try{
   await operation(db,'candidates','readwrite',s=>req(s.add(base,id)));
   await parseSnapshot(blob,{idb:ns.idb,signal:o.signal,onRecord:async(r,raw)=>{
    guard(o);await operation(db,'rows','readwrite',s=>req(s.add(r,[id,r.ordinal])));
    const saved=await operation(db,'rows','readonly',s=>req(s.get([id,r.ordinal])));
    ck(saved?.database===r.database&&saved.store===r.store&&saved.ordinal===r.ordinal,'TERRAIN-COPIE-LIGNE');
    await assertExactBlob(raw,encodeRecord([saved.key,saved.value]),{active:()=>active(o.signal)&&visible()});
    // Retain a bounded fingerprint and location, never a reference to the spool.
    expected.push({database:r.database,store:r.store,hash:await rowDigest(raw,()=>active(o.signal)&&visible())})
   }});
   ck(expected.length===manifest.rowCount,'TERRAIN-COPIE-INCOMPLETE');await same(base,await operation(db,'candidates','readonly',s=>req(s.get(id))));
   return {id,base,expected}
  }finally{db.close()}
 }
 async function finalize(x,o){
  guard(o);const db=await openCopy();ck(db,'TERRAIN-COPIE-ABSENTE');try{
   const {id,base,expected}=x;await same(base,candidate(await operation(db,'candidates','readonly',s=>req(s.get(id)))));
   const range=IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);ck(await operation(db,'rows','readonly',s=>req(s.count(range)))===expected.length,'TERRAIN-COPIE-NOMBRE');
   for(let i=0;i<expected.length;i++){guard(o);const e=expected[i],r=await operation(db,'rows','readonly',s=>req(s.get([id,i])));ck(r?.ordinal===i&&r.database===e.database&&r.store===e.store&&await rowDigest(encodeRecord([r.key,r.value]),()=>active(o.signal)&&visible())===e.hash,'TERRAIN-COPIE-PERSISTANCE')}
   const marked={...base,status:'VERIFIED'};
   guard(o);await operation(db,'candidates','readwrite',s=>new Promise((ok,no)=>{const r=s.get(id);r.onerror=()=>no(r.error);r.onsuccess=()=>{try{ck(r.result?.status==='INCOMPLETE'&&JSON.stringify(r.result)===JSON.stringify(base),'TERRAIN-COPIE-CONFLIT');const w=s.put(marked,id);w.onsuccess=ok;w.onerror=()=>no(w.error)}catch(e){no(e)}}}));
   await same(marked,await operation(db,'candidates','readonly',s=>req(s.get(id))));return {id,status:'VERIFIED',rows:base.manifest.rowCount,candidateCreated:true,verifiedAfterTemporaryRemoval:true,isolatedReadbackVerified:true,...flags()}
  }finally{db.close()}
 }
 async function restoreCopy(files,password,o={}){
  guard(o);ck(o.isolatedConfirmed===true,'CONSENTEMENT-COPIE-TERRAIN');const release=await acquireRecorderLease(locks);
  try{return await withRestoreLease(async()=>{const x=await receive(files,password,o,p=>stage(p,o));ck(x.temporaryRemoved,'TERRAIN-COPIE-NETTOYAGE');return {...await finalize(x,o),exactGeneratedSetVerified:x.exactGeneratedSetVerified,temporaryRemoved:true}}, {locks:ns.backupLocks,signal:o.signal})}finally{release()}
 }
 async function listCopies(o={}){
  guard(o);const release=await acquireRecorderLease(locks);try{
   const db=await openCopy();if(!db)return [];try{
    const t=db.transaction(['candidates','rows']),done=complete(t),s=t.objectStore('candidates'),rows=t.objectStore('rows');done.catch(()=>{});
    const result=await new Promise((ok,no)=>{const a=[],r=s.openCursor();r.onerror=()=>no(r.error);r.onsuccess=()=>{try{const c=r.result;if(!c){ok(a);return}guard(o);const v=candidate(c.value);ck(uuid(c.key),'TERRAIN-COPIE-ID');const q=rows.count(IDBKeyRange.bound([c.key,0],[c.key,Number.MAX_SAFE_INTEGER]));q.onerror=()=>no(q.error);q.onsuccess=()=>{a.push({id:c.key,status:q.result>v.manifest.rowCount||v.status==='VERIFIED'&&q.result!==v.manifest.rowCount?'REVIEW':v.status,rows:q.result,expectedRows:v.manifest.rowCount,metadataListingOnly:true,...flags()});c.continue()}}catch(e){no(e)}}});
    await done;return result
   }finally{db.close()}
  }finally{release()}
 }
 return Object.freeze({exportArchive,verify,restoreCopy,listCopies,...flags()})
}

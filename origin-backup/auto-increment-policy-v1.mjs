// R30B: read-only recovery preflight. Numeric event IDs are local ordering keys,
// not proof of the historical state of IndexedDB's internal key generator.
import * as v1 from './snapshot-v1.mjs';import * as v2 from './snapshot-v2.mjs';import * as v3 from './snapshot-v3.mjs';
import {MEMORY_DB} from './inventory-v3.mjs';
import {validateV4DatabaseRows} from './v4-backup-validation.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
const formats=new Map([v1,v2,v3].map(v=>[v.SNAPSHOT_SCHEMA,v]));
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
export async function assessAutoIncrementManifest(manifest,{memoryStores=null}={}){
 const format=formats.get(manifest?.schema);ck(format,'ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE');format.validateManifest(manifest);
 const stores=[];let verifiedMemory=false;
 for(const d of manifest.databases)for(const s of d.stores){
  if(!s.autoIncrement)continue;
  const entry={database:d.name,store:s.name,rows:s.count,status:'REVIEW',reason:'AUTO-INCREMENT-NON-QUALIFIE'};
  if(d.name===MEMORY_DB&&s.name==='events'&&s.keyPath===null&&s.indexes.length===0){
   if(!Array.isArray(memoryStores)){entry.reason='JOURNAL-NON-RELUE'}
   else{
    // Full semantic replay is needed; merely seeing sequential keys is insufficient.
    await validateV4DatabaseRows(MEMORY_DB,memoryStores);
    for(const store of d.stores)ck(memoryStores.find(x=>x.name===store.name)?.rows.length===store.count,'JOURNAL-NOMBRE');
    const events=memoryStores.find(x=>x.name==='events').rows;
    verifiedMemory=true;
    if(events.every(([key],i)=>Number.isSafeInteger(key)&&key===i+1)&&events.length<Number.MAX_SAFE_INTEGER){entry.status='APPEND-ORDER-QUALIFIED';entry.reason='JOURNAL-APPEND-ONLY-CONTIGU'}
    else entry.reason='JOURNAL-SEQUENCE-NON-CONTIGUE';
   }
  }
  stores.push(entry);
 }
 return {format:manifest.schema,autoIncrementStores:stores.length,stores,semanticMemoryReplayVerified:verifiedMemory,
  logicalAppendOrderQualified:stores.every(s=>s.status==='APPEND-ORDER-QUALIFIED'),historicGeneratorPositionProven:false,
  operationalRestoreAuthorized:false,activationAuthorized:false};
}
// Fully authenticate (including structure and V4 semantics), then assess only
// the declared stores. No probing/aborting a write against live sources.
export async function assessSelectedArchiveAutoIncrement(files,password,{explicit=false,idb=globalThis.indexedDB,storage,locks,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 const ordered=await orderBackupVolumes(files,password,{explicit:true,signal,progress:(n,t)=>progress(n,t,'ordre-authentifie')});
 const verified=await withVolumeSpool(async spool=>{
  const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,onPart:(piece,header)=>spool.append(piece,header)});
  const format=formats.get(closing.meta?.schema);ck(format,'ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE');
  const blob=await spool.finish(closing.totalBytes);let memoryStores=null;
  const manifest=await format.parseSnapshot(blob,{signal,idb,onManifest:m=>{const memory=m.databases.find(d=>d.name===MEMORY_DB&&d.version!==null);if(memory)memoryStores=memory.stores.map(s=>({name:s.name,rows:[]}))},
   onRecord:r=>{if(r.database===MEMORY_DB)memoryStores.find(s=>s.name===r.store).rows.push([r.key,r.value]);progress(r.ordinal+1,closing.meta.rows,'structure')}});
  ck(closing.meta.rows===manifest.rowCount&&closing.meta.databases===manifest.databases.filter(d=>d.version!==null).length&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
  return assessAutoIncrementManifest(manifest,{memoryStores});
 },{explicit:true,storage,locks,signal});
 ck(active(signal)&&verified.temporaryRemoved,'RELECTURE-NETTOYAGE');
 return {...verified.result,selectedFilesVerified:true,temporaryRemoved:true,liveRestorePerformed:false};
}

// R30C: read-only empty-origin preflight; never authorizes or performs live writes.
// Snapshot digest is an ephemeral comparison aid, not a proof of storage location.
import * as v1 from './snapshot-v1.mjs';import * as v2 from './snapshot-v2.mjs';import * as v3 from './snapshot-v3.mjs';
import {inspectOrigin,MEMORY_DB} from './inventory-v3.mjs';
import {assessAutoIncrementManifest} from './auto-increment-policy-v1.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {sha} from '../supplement/container.mjs';
const formats=new Map([v1,v2,v3].map(v=>[v.SNAPSHOT_SCHEMA,v])),enc=new TextEncoder(),ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
export async function inspectEmptyRecoveryTarget({explicit=false,idb=globalThis.indexedDB,local=globalThis.localStorage,signal}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const inv=await inspectOrigin({explicit:true,idb,storage:local});
 const existingDatabases=inv.databases.filter(d=>d.version!==null).length,existingLocalKeys=inv.localKeys.filter(k=>k.present).length;
 ck(active(signal),'INTERROMPU');return {empty:existingDatabases===0&&existingLocalKeys===0&&inv.unknownDatabases.length===0&&inv.unknownLocalKeys.length===0,existingDatabases,existingLocalKeys,unknownDatabases:inv.unknownDatabases.length,unknownLocalKeys:inv.unknownLocalKeys.length,otherOriginDataRead:false,operationalRestoreAuthorized:false};
}
export async function recoverySnapshotDigest(blob,signal){
 ck(blob instanceof Blob&&active(signal),'ARCHIVE');let h=await sha(enc.encode(JSON.stringify(['R30C-recovery-snapshot-v1',blob.size])));
 for(let p=0;p<blob.size;p+=4*1024**2){ck(active(signal),'INTERROMPU');h=await sha(enc.encode(JSON.stringify([h,await sha(await blob.slice(p,p+4*1024**2).arrayBuffer())])))}
 ck(active(signal),'INTERROMPU');return h
}
export async function prepareEmptyOriginRestore(files,password,{explicit=false,idb=globalThis.indexedDB,local=globalThis.localStorage,storage,locks,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const targetOptions={explicit:true,idb,local,signal};
 const before=await inspectEmptyRecoveryTarget(targetOptions);ck(before.empty,'CIBLE-NON-VIDE');
 const ordered=await orderBackupVolumes(files,password,{explicit:true,signal,progress:(n,t)=>progress(n,t,'ordre-authentifie')});
 const verified=await withVolumeSpool(async spool=>{
  const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,onPart:(piece,header)=>spool.append(piece,header)});
  const version=formats.get(closing.meta?.schema);ck(version,'ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE');
  const blob=await spool.finish(closing.totalBytes);let memoryStores=null;
  const manifest=await version.parseSnapshot(blob,{signal,idb,onManifest:m=>{const memory=m.databases.find(d=>d.name===MEMORY_DB&&d.version!==null);if(memory)memoryStores=memory.stores.map(s=>({name:s.name,rows:[]}))},
   onRecord:r=>{if(r.database===MEMORY_DB)memoryStores.find(s=>s.name===r.store).rows.push([r.key,r.value]);progress(r.ordinal+1,closing.meta.rows,'structure')}});
  const databases=manifest.databases.filter(d=>d.version!==null).length;
  ck(closing.meta.rows===manifest.rowCount&&closing.meta.databases===databases&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
  const generator=await assessAutoIncrementManifest(manifest,{memoryStores});
  return {format:manifest.schema,databases,rows:manifest.rowCount,localKeysPresent:manifest.local.filter(x=>x.present).length,bytes:closing.totalBytes,
   targetDatabaseNames:manifest.databases.filter(d=>d.version!==null).map(d=>d.name),targetLocalKeys:manifest.local.filter(x=>x.present).map(x=>x.key),
   snapshotDigest:await recoverySnapshotDigest(blob,signal),generator};
 },{explicit:true,storage,locks,signal});
 ck(active(signal)&&verified.temporaryRemoved,'RELECTURE-NETTOYAGE');
 const after=await inspectEmptyRecoveryTarget(targetOptions);ck(after.empty,'CIBLE-MODIFIEE');
 const r=verified.result;return {...r,emptyTargetVerified:true,eligibleForEmptyTargetTest:r.generator.logicalAppendOrderQualified,temporaryRemoved:true,operationalRestoreAuthorized:false,liveRestorePerformed:false,activationAuthorized:false,navigationAuthorized:false};
}

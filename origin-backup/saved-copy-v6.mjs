// R32U: separate download request from authenticated verification of reselected files.
// Never create a restored candidate, read live sources during verification, or store secrets.
import * as v1 from './snapshot-v1.mjs';
import * as v2 from './snapshot-v2.mjs';
import * as v3 from './snapshot-v3.mjs';
import * as v4 from './snapshot-v4.mjs';
import * as v5 from './snapshot-v5.mjs';
import * as v6 from './snapshot-v6.mjs';
import {fingerprint} from '../supplement/container.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
const schema='CCAI-origin-export-receipt-v2',formats=new Map([v1,v2,v3,v4,v5,v6].map(v=>[v.SNAPSHOT_SCHEMA,v]));
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
export function validateExportReceipt(r){
 ck(r&&Object.keys(r).sort().join('|')==='closingFingerprint|format|schema|volumeCount'&&r.schema===schema&&formats.has(r.format)&&Number.isSafeInteger(r.volumeCount)&&r.volumeCount>=1&&typeof r.closingFingerprint==='string'&&/^[a-f0-9]{64}$/.test(r.closingFingerprint),'RECU-SAUVEGARDE');
 return r
}
// Only the authenticated closing volume binds the complete preceding chain.
// Return the receipt only after the generator completed successfully; never persist it.
export async function* exportWithReceipt(password,confirmation,options={}){
 ck(options.explicit===true&&active(options.signal),'CONSENTEMENT');
 const iterator=v6.exportOriginSnapshot(password,confirmation,options);let count=0,closing=null;
 try{
  for await(const v of iterator){
   ck(active(options.signal)&&!closing&&v.index===count&&v.proof?.localReadbackVerified===true,'RELECTURE-VOLUME');
   if(v.final){ck(v.proof.allGeneratedVolumesReadbackVerified===true&&count>0,'CLOTURE');closing=v;continue}
   count++;yield {...v,receipt:null,downloadVerified:false}
  }
  ck(closing&&active(options.signal),'CLOTURE');
  const receipt=Object.freeze(validateExportReceipt({schema,format:v6.SNAPSHOT_SCHEMA,volumeCount:count,closingFingerprint:await fingerprint(closing.file,()=>active(options.signal))}));
  ck(active(options.signal),'INTERROMPU');yield {...closing,receipt,downloadVerified:false};
 }finally{await iterator.return()}
}
// Picker order and filename are not trusted. Both authentication and full content
// parse must succeed, and the private spool must be removed before any proof returns.
export async function verifySavedOriginVolumes(files,password,{explicit=false,receipt=null,signal,progress=()=>{},idb=globalThis.indexedDB,storage,locks}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 // Copy only the receipt's non-secret fields to prevent mutation during awaits.
 const expected=receipt===null?null:Object.freeze({...validateExportReceipt(receipt)});
 const ordered=await orderBackupVolumes(files,password,{explicit:true,signal,progress:(n,t)=>progress(n,t,'ordre-authentifie')});
 const verified=await withVolumeSpool(async spool=>{
  const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,progress:(n,t)=>progress(n,t,'dechiffrement'),onPart:(piece,header)=>spool.append(piece,header)});
  const version=formats.get(closing.meta?.schema);ck(version,'ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE');
  const closingFingerprint=await fingerprint(ordered.files.at(-1),()=>active(signal));
  if(expected)ck(expected.format===version.SNAPSHOT_SCHEMA&&expected.volumeCount===closing.volumeCount&&expected.closingFingerprint===closingFingerprint,'RECU-DIFFERENT');
  const blob=await spool.finish(closing.totalBytes);
  const manifest=await version.parseSnapshot(blob,{signal,idb,onRecord:r=>progress(r.ordinal+1,closing.meta.rows,'structure')});
  const databases=manifest.databases.filter(d=>d.version!==null).length;
  ck(closing.meta.rows===manifest.rowCount&&closing.meta.databases===databases&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
  ck(active(signal),'INTERROMPU');
  return {format:version.SNAPSHOT_SCHEMA,databases,rows:manifest.rowCount,volumeCount:closing.volumeCount,bytes:closing.totalBytes};
 },{explicit:true,signal,storage,locks});
 ck(active(signal)&&verified.temporaryRemoved===true,'RELECTURE-NETTOYAGE');
 return {...verified.result,selectedFilesVerified:true,authenticatedOrder:true,exactGeneratedSetVerified:expected!==null,temporaryRemoved:true,candidateCreated:false,liveRestorePerformed:false,storageLocationVerified:false,externalBackupVerified:false,activationAuthorized:false,navigationAuthorized:false};
}

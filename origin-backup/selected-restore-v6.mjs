// R32S: version dispatch from authenticated closing metadata, never filename.
// Dedicated existing isolated restorers remain unchanged.
import * as stage1 from './staging-v1.mjs';import * as stage2 from './staging-v2.mjs';import * as stage3 from './staging-v3-readable-v1.mjs';
import * as recovery1 from './recovery-v1.mjs';import * as recovery2 from './recovery-v2.mjs';import * as recovery3 from './recovery-v3.mjs';
import {SNAPSHOT_SCHEMA as s1} from './snapshot-v1.mjs';import {SNAPSHOT_SCHEMA as s2} from './snapshot-v2.mjs';import {SNAPSHOT_SCHEMA as s3} from './snapshot-v3.mjs';
import * as stage4 from './staging-v4.mjs';import * as recovery4 from './recovery-v4.mjs';
import {SNAPSHOT_SCHEMA as s4} from './snapshot-v4.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import * as stage5 from './staging-v5.mjs';import * as recovery5 from './recovery-v5.mjs';
import {SNAPSHOT_SCHEMA as s5} from './snapshot-v5.mjs';
import * as stage6 from './staging-v6.mjs';import * as recovery6 from './recovery-v6.mjs';
import {SNAPSHOT_SCHEMA as s6} from './snapshot-v6.mjs';
const formats=new Map([[s1,{stage:stage1,recovery:recovery1}],[s2,{stage:stage2,recovery:recovery2}],[s3,{stage:stage3,recovery:recovery3}],[s4,{stage:stage4,recovery:recovery4}],[s5,{stage:stage5,recovery:recovery5}],[s6,{stage:stage6,recovery:recovery6}]]);
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted,safeCount=n=>Number.isSafeInteger(n)&&n>=0;
export async function restoreSelectedOriginVolumes(files,password,options={}){
 const {explicit=false,isolatedConfirmed=false,signal,progress=()=>{}}=options;
 ck(explicit===true&&isolatedConfirmed===true&&active(signal),'CONSENTEMENT-COPIE-ISOLEE');
 // Reorder references without loading the complete plaintext in memory. A first
 // reading authenticates the closure and establishes the supported format. The
 // existing dedicated restorer independently authenticates and validates all
 // records, writes only its isolated candidate, then verifies persisted bytes.
 const ordered=await orderBackupVolumes(files,password,{explicit:true,signal,progress:(n,t)=>progress(n,t,'ordre-authentifie')});
 const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,onPart:()=>{},progress:(n,t)=>progress(n,t,'identification')});
 const format=closing.meta?.schema,api=formats.get(format);ck(api,'ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE');
 ck(safeCount(closing.meta.rows)&&safeCount(closing.meta.databases)&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false,'CLOTURE-MANIFESTE');
 ck(active(signal),'INTERROMPU');
 const proof=await api.stage.restoreOriginVolumes(ordered.files,password,{...options,explicit:true,progress});
 ck(proof.status==='VERIFIED'&&proof.verifiedAfterTemporaryRemoval===true&&proof.isolatedReadbackVerified===true&&proof.rows===closing.meta.rows&&proof.databases===closing.meta.databases&&proof.liveRestorePerformed===false&&proof.activationAuthorized===false,'RESTAURATION-PREUVE');
 return {...proof,format,authenticatedOrder:true,candidateCreated:true,operationalDataRestored:false,navigationAuthorized:false};
}
// Read only the six known staging bases, never live data or candidate contents.
export async function listAllRecoveryCandidates({explicit=false,idb=globalThis.indexedDB,signal}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 const result=[];
 for(const [format,api] of formats){ck(active(signal),'INTERROMPU');const records=await api.recovery.listRecoveryCandidates({explicit:true,idb});for(const record of records)result.push({...record,format})}
 ck(active(signal),'INTERROMPU');return result;
}
// Exact version and identifier, explicit confirmation, only an INCOMPLETE
// candidate. The original implementation rechecks the status under its lease.
export async function discardSelectedIncompleteCandidate(format,id,{explicit=false,confirmation,idb=globalThis.indexedDB,locks=globalThis.navigator?.locks,signal}={}){
 ck(explicit===true&&confirmation===id&&typeof id==='string'&&formats.has(format)&&active(signal),'CONFIRMATION-SUPPRESSION');
 const api=formats.get(format),list=await api.recovery.listRecoveryCandidates({explicit:true,idb});
 ck(list.some(r=>r.id===id&&r.status==='INCOMPLETE'),'CANDIDAT-INCOMPLET-REQUIS');
 return {...await api.recovery.discardIncompleteCandidate(id,{explicit:true,confirmation,idb,locks,signal}),format};
}

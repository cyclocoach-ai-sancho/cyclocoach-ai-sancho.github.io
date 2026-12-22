// Isolated R34N. Exact V6 saved-set authentication and descriptive comparison.
// No restore, export, secret persistence, network, or live writes. Date of
// export is not encoded in the V6 receipt; a declared date is not a proof.
// Legacy rows and native DEVICE journals may overlap: NEVER add their counts.
import {captureSnapshot,parseSnapshot,SNAPSHOT_SCHEMA} from './snapshot-v6.mjs';
import {ACTIVITY_DB,REPORT_DB} from './inventory-v6.mjs';
import {encodeRecord} from './record-v3.mjs';
import {validateExportReceipt} from './saved-copy-v6.mjs';
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {fingerprint,sha} from '../supplement/container.mjs';
import {defaultThresholds} from './backup-freshness-r34e.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},safe=n=>Number.isSafeInteger(n)&&n>=0,active=s=>!s?.aborted;
const noAction=()=>({restorationPerformed:false,backupCreated:false,secretPersisted:false,activationAuthorized:false,externalCopiesIndependentlyVerified:false,uniqueTotalActivities:null,atomicAcrossDatabases:false});
const guard=o=>ck(o.explicit===true&&o.atRest===true&&o.idleConfirmed===true&&active(o.signal),'CONFIRMATION-A-L-ARRET');
// Length and chunk digests; no aggregate arrayBuffer and no 256 MiB aggregate cap.
const digest=async(b,signal)=>{
 const hashes=[];for(let i=0;i<b.size;i+=4*1024**2){ck(active(signal),'INTERROMPU');hashes.push(await sha(await b.slice(i,i+4*1024**2).arrayBuffer()))}
 ck(active(signal),'INTERROMPU');return sha(new TextEncoder().encode(JSON.stringify({size:b.size,hashes})));
};
async function inventory(blob,{signal,idb}){
 const native=new Map(),legacy=new Map();
 const part=(key,kind,hash)=>{const a=native.get(key)??{};ck(!Object.hasOwn(a,kind),'ACTIVITY-DUPLICATE');a[kind]=hash;native.set(key,a)};
 const manifest=await parseSnapshot(blob,{signal,idb,onRecord:async(r,raw)=>{
  if(r.database==='CycloCoach'&&r.store==='rides'){
   const k=await digest(encodeRecord(r.key),signal);ck(!legacy.has(k),'LEGACY-DUPLICATE');legacy.set(k,await digest(raw,signal));
  }else if(r.database===ACTIVITY_DB&&['sessions','analyses'].includes(r.store)){
   part(r.key,r.store,await digest(raw,signal));
  }else if(r.database===REPORT_DB&&r.store==='reports'){
   part(r.key,'coachReport',await digest(raw,signal));
  }
 }});
 // Journal validation already checks all event rows against the session head;
 // coach report validation binds the FIT digest and analysis to the journal.
 for(const a of native.values())ck(typeof a.sessions==='string','ACTIVITY-SESSION-ABSENT');
 return {native:new Map([...native].map(([key,v])=>[key,JSON.stringify([v.sessions,v.analyses??null,v.coachReport??null])])),legacy,manifest};
}
function delta(before,after){
 let added=0,changed=0,removed=0;
 for(const [k,v] of after){if(!before.has(k))added++;else if(before.get(k)!==v)changed++}
 for(const k of before.keys())if(!after.has(k))removed++;
 return {added,changed,removed,newOrChanged:added+changed,before:before.size,current:after.size};
}
async function exact(a,b,signal){
 try{await assertExactBlob(a,b,{active:()=>active(signal)});return true}catch(e){if(['RELECTURE-TAILLE','RELECTURE-OCTETS'].includes(e?.message))return false;throw e}
}
function time(o){
 const now=o.nowMs??Date.now(),date=o.exportedAtMs??null,t=o.thresholds??defaultThresholds;
 ck(safe(now)&&(date===null||safe(date)&&date<=now)&&safe(t.days)&&t.days>=1&&t.days<=365&&safe(t.activities)&&t.activities>=1&&t.activities<=1000,'CLOCK-OR-THRESHOLD');
 return {now,date,thresholds:{days:t.days,activities:t.activities},ageDays:date===null?null:(now-date)/86400000};
}
// Internal helper handles only exact original V6 receipt. Selected-only archive
// is not treated as original and yields no freshness result.
async function review(files,password,o,currentCapture,currentSource){
 guard(o);const t=time(o),r=o.originalExportReceipt===null||o.originalExportReceipt===undefined?null:Object.freeze({...validateExportReceipt(o.originalExportReceipt)});
 if(!r)return {status:'ORIGINAL-EXPORT-IDENTITY-UNKNOWN',nativeActivities:null,legacyRideRows:null,ageDays:null,freshnessReminder:true,...noAction()};
 ck(r.format===SNAPSHOT_SCHEMA,'FORMAT-V6-REQUIS');
 const selected=await orderBackupVolumes(files,password,{explicit:true,signal:o.signal});
 ck(selected.volumeCount===r.volumeCount&&await fingerprint(selected.files.at(-1),()=>active(o.signal))===r.closingFingerprint,'RECU-EXPORT-DIFFERENT');
 const v=await withVolumeSpool(async spool=>{
  const closing=await readBackupVolumes(selected.files,password,{explicit:true,signal:o.signal,onPart:(p,h)=>spool.append(p,h)});
  ck(closing.meta?.schema===SNAPSHOT_SCHEMA&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false&&closing.volumeCount===r.volumeCount,'CLOTURE-V6');
  const saved=await spool.finish(closing.totalBytes),previous=await inventory(saved,o);
  ck(previous.manifest.rowCount===closing.meta.rows&&previous.manifest.databases.filter(d=>d.version!==null).length===closing.meta.databases,'CLOTURE-MANIFESTE');
  const current=await currentCapture(),latest=await inventory(current,o),identical=await exact(saved,current,o.signal);
  const nativeActivities=delta(previous.native,latest.native),legacyRideRows=delta(previous.legacy,latest.legacy);
  const thresholdReached=(t.ageDays!==null&&t.ageDays>=t.thresholds.days)||nativeActivities.newOrChanged>=t.thresholds.activities||legacyRideRows.newOrChanged>=t.thresholds.activities||nativeActivities.removed>0||legacyRideRows.removed>0;
  let status=thresholdReached?'EXPORT-STALE':!identical?'DATA-DIFFERENT-FROM-EXPORT':t.date===null?'EXPORT-DATE-UNKNOWN':'NO-DATA-DIFFERENCE-OBSERVED';
  return {status,exactOriginalReceiptMatched:true,authenticatedSnapshotVerified:true,currentSource,
   nativeActivities,legacyRideRows,allSnapshotBytesIdentical:identical,
   ageDays:t.ageDays,exportedAtMs:t.date,exportDateEvidence:t.date===null?'UNKNOWN':'DECLARED-NOT-AUTHENTICATED',
   localClockVerified:false,freshnessReminder:status!=='NO-DATA-DIFFERENCE-OBSERVED',...noAction()};
 },{explicit:true,signal:o.signal,storage:o.spoolStorage,locks:o.locks});
 ck(v.temporaryRemoved===true&&active(o.signal),'NETTOYAGE');
 return {...v.result,temporaryRemoved:true};
}
// Comparison of supplied snapshot is explicitly not a live-data observation.
export async function reviewSelectedSnapshotFreshness(files,password,currentSnapshot,o={}){
 return review(files,password,o,async()=>{ck(currentSnapshot instanceof Blob,'SNAPSHOT');return currentSnapshot},'SUPPLIED-SNAPSHOT');
}
// Actual read-only current origin. Two complete captures must agree, no inferred
// atomicity. Use only after later explicit stationary user approval.
export async function reviewCurrentOriginFreshness(files,password,o={}){
 return review(files,password,o,async()=>{
  const options={explicit:true,idleConfirmed:true,idb:o.idb,storage:o.localStorage,signal:o.signal};
  const a=await captureSnapshot(options),b=await captureSnapshot(options);
  await assertExactBlob(a.blob,b.blob,{active:()=>active(o.signal)});
  return a.blob;
 },'TWO-READONLY-CAPTURES');
}

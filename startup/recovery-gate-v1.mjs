// Startup contract for the future consolidated application, NON-ACTIVE.
// Read only; the journal belongs to this origin and must never be copied
// into an exported personal archive. No drive/path, secret or private rows.
import * as v1 from '../origin-backup/snapshot-v1.mjs';import * as v2 from '../origin-backup/snapshot-v2.mjs';import * as v3 from '../origin-backup/snapshot-v3.mjs';
import {DATABASES,LOCAL_KEYS} from '../origin-backup/inventory-v3.mjs';
import {recoverySnapshotDigest} from '../origin-backup/empty-origin-preflight-v1.mjs';
export const RECOVERY_JOURNAL_DB='cyclocoach-origin-recovery-journal-v1',RECOVERY_JOURNAL_SCHEMA='CCAI-origin-recovery-startup-v1',RECOVERY_JOURNAL_STORE='state',RECOVERY_JOURNAL_KEY='current';
const formats=new Map([v1,v2,v3].map(v=>[v.SNAPSHOT_SCHEMA,v])),names=new Set(DATABASES.map(d=>d.name));
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function validateRecoveryMarker(j){
 ck(j&&Object.keys(j).sort().join('|')==='admitted|databases|format|id|localKeys|rows|schema|snapshotDigest|state|verified'&&j.schema===RECOVERY_JOURNAL_SCHEMA&&uuid(j.id)&&formats.has(j.format)&&hex(j.snapshotDigest)&&safe(j.databases)&&j.databases<=DATABASES.length&&safe(j.rows)&&safe(j.localKeys)&&j.localKeys<=LOCAL_KEYS.length,'RECOVERY-JOURNAL-INCONNU');
 const flags={BUILDING:[false,false],ROLLBACK:[false,false],ROLLED_BACK:[false,false],VERIFIED_PENDING_ADMISSION:[true,false],ADMITTED:[true,true]},expected=flags[j.state];
 ck(Object.prototype.hasOwnProperty.call(flags,j.state)&&j.verified===expected[0]&&j.admitted===expected[1],'RECOVERY-JOURNAL-ETAT');return j
}
export async function readRecoveryMarker({explicit=false,idb=globalThis.indexedDB,signal}={}){
 ck(explicit===true&&active(signal)&&typeof idb?.databases==='function','RECOVERY-INVENTAIRE');
 const matches=(await idb.databases()).filter(d=>d.name===RECOVERY_JOURNAL_DB);ck(active(signal)&&matches.length<=1,'RECOVERY-DOUBLON');if(!matches.length)return null;
 ck(matches[0].version===1,'RECOVERY-VERSION');
 const db=await new Promise((ok,no)=>{const r=idb.open(RECOVERY_JOURNAL_DB);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('RECOVERY-DISPARU'))};r.onblocked=()=>{failed=true;no(Error('RECOVERY-OCCUPE'))};r.onerror=()=>no(Error('RECOVERY-LECTURE'));r.onsuccess=()=>{const d=r.result;if(failed||d.version!==1||[...d.objectStoreNames].join(',')!==RECOVERY_JOURNAL_STORE){d.close();no(Error('RECOVERY-SCHEMA'));return}d.onversionchange=()=>d.close();ok(d)}})
 try{
  const result=await new Promise((ok,no)=>{const tx=db.transaction(RECOVERY_JOURNAL_STORE,'readonly'),s=tx.objectStore(RECOVERY_JOURNAL_STORE),r=s.get(RECOVERY_JOURNAL_KEY),c=s.count(),shape={keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes:s.indexNames.length};tx.oncomplete=()=>ok({record:r.result,count:c.result,...shape});tx.onabort=()=>no(Error('RECOVERY-LECTURE'))});
  ck(active(signal)&&result.count===1&&result.keyPath===null&&!result.autoIncrement&&result.indexes===0,'RECOVERY-JOURNAL-SCHEMA');return validateRecoveryMarker(result.record)
 }finally{db.close()}
}
const base=(status,dataAccessAllowed=false)=>({status,dataAccessAllowed,activationAuthorized:false,navigationAuthorized:false,automaticPrescription:false,corosAuthorized:false});
export async function evaluateRecoveryStartup({explicit=false,idb=globalThis.indexedDB,signal}={}){
 ck(explicit===true,'CONSENTEMENT');
 try{
  const j=await readRecoveryMarker({explicit:true,idb,signal});ck(active(signal),'INTERROMPU');
  if(j===null)return base('NO-RECOVERY-JOURNAL',true);
  if(j.state==='ADMITTED')return base('RECOVERY-ADMITTED',true);
  if(j.state==='VERIFIED_PENDING_ADMISSION')return base('RECOVERY-ADMISSION-REQUIRED');
  if(j.state==='ROLLED_BACK')return base('RECOVERY-RETRY-REQUIRED');
  return base('RECOVERY-BLOCKED')
 }catch(e){return {...base(signal?.aborted?'RECOVERY-INTERRUPTED':'RECOVERY-REVIEW'),reason:String(e.message).slice(0,100)}}
}
// Filter a journal ONLY after reading its exact expected shape. Every inventory
// scan checks the same marker again, before filtering the single exact name.
// No unknown operational DB/keys are suppressed. open() is limited to the
// enumerated source DBs. This is a read path, not a bypass for restoration.
function scopedReadSource(idb,expected,signal){
 return Object.freeze({
  async databases(){ck(active(signal)&&same(await readRecoveryMarker({explicit:true,idb,signal}),expected),'RECOVERY-JOURNAL-MODIFIE');const all=await idb.databases();ck(active(signal)&&same(await readRecoveryMarker({explicit:true,idb,signal}),expected)&&all.filter(d=>d.name===RECOVERY_JOURNAL_DB).length===(expected===null?0:1),'RECOVERY-JOURNAL-MODIFIE');return all.filter(d=>d.name!==RECOVERY_JOURNAL_DB)},
  open(name){ck(names.has(name),'RECOVERY-SOURCE-NON-RECENSEE');return idb.open(name)},
  cmp(a,b){return idb.cmp(a,b)}
 })
}
export async function recoveryAwareSourceIdb({explicit=false,idb=globalThis.indexedDB,signal}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 const marker=await readRecoveryMarker({explicit:true,idb,signal});ck(active(signal)&&(marker===null||marker.state==='ADMITTED'),'RECOVERY-SOURCE-BLOQUEE');
 return scopedReadSource(idb,marker,signal);
}
// The completed but not admitted archive must match the reconstructed source
// before a future explicit admission. This function never writes the marker.
export async function verifyPendingRecovery({explicit=false,idleConfirmed=false,confirmation,idb=globalThis.indexedDB,local=globalThis.localStorage,signal}={}){
 ck(explicit===true&&idleConfirmed===true&&active(signal),'CONSENTEMENT-ARRET-AUTRES-ONGLETS');
 const j=await readRecoveryMarker({explicit:true,idb,signal});ck(j?.state==='VERIFIED_PENDING_ADMISSION'&&confirmation===j.id,'RECOVERY-ADMISSION-CONFIRMATION');
 const version=formats.get(j.format),scoped=scopedReadSource(idb,j,signal);
 const snapshot=await version.captureSnapshot({explicit:true,idleConfirmed:true,idb:scoped,storage:local,signal});
 ck(snapshot.manifest.rowCount===j.rows&&snapshot.manifest.databases.filter(d=>d.version!==null).length===j.databases&&snapshot.manifest.local.filter(x=>x.present).length===j.localKeys&&await recoverySnapshotDigest(snapshot.blob,signal)===j.snapshotDigest,'RECOVERY-COMPARAISON');
 ck(active(signal)&&same(await readRecoveryMarker({explicit:true,idb,signal}),j),'RECOVERY-JOURNAL-MODIFIE');
 return {id:j.id,comparisonVerified:true,admissionStillRequired:true,dataAccessAllowed:false,activationAuthorized:false,navigationAuthorized:false}
}

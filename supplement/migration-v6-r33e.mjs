// R33E — single-phone continuity: source read-only; candidate only on a future
// separate empty phone. This is not a live restorer or a profile/device detector.
import {orderBackupVolumes,readBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {fingerprint} from './container.mjs';
import {validateExportReceipt,verifySavedOriginVolumes} from '../origin-backup/saved-copy-v6.mjs';
import {restoreSelectedOriginVolumes} from '../origin-backup/selected-restore-v6.mjs';
import {inspectSecondProfileTarget} from '../origin-backup/second-profile-preflight-r33d.mjs';
import {DATABASES,STAGING} from '../origin-backup/inventory-v6.mjs';
import {SNAPSHOT_SCHEMA,parseSnapshot} from '../origin-backup/snapshot-v6.mjs';
import {withVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {encodeRecord} from '../origin-backup/record-v3.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';

export const MIGRATION_SCHEMA='CCAI-migration-V6-receipt-r33e-v1';
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>!s?.aborted,safe=n=>Number.isSafeInteger(n)&&n>=0,hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const flags=()=>({liveRestorePerformed:false,operationalDataRestored:false,activationAuthorized:false,navigationAuthorized:false});
function guard(o) {ck(o.explicit===true&&o.atRest===true&&o.idleConfirmed===true&&active(o.signal),'CONFIRMATION-A-L-ARRET');}
function targetGuard(o){guard(o);ck(o.newPhoneDeclared===true&&o.sourceBackupPreserved===true,'NOUVEAU-TELEPHONE-ET-SAUVEGARDE-PRESERVEE');}
const options=o=>({explicit:true,signal:o.signal,progress:o.progress,idb:o.idb,storage:o.storage,locks:o.locks});
const input=files=>{ck(Array.isArray(files)&&files.length>=2&&files.every(f=>f instanceof Blob&&f.size>0),'VOLUMES');return files.slice()};
function exportReceipt(p){return validateExportReceipt({schema:'CCAI-origin-export-receipt-v2',format:SNAPSHOT_SCHEMA,volumeCount:p.volumeCount,closingFingerprint:p.closingFingerprint});}
export function validateMigrationReceipt(p){
 ck(p&&Object.keys(p).sort().join('|')==='closingFingerprint|databases|format|originalExportReceiptVerified|rows|schema|snapshotBytes|volumeCount'&&p.schema===MIGRATION_SCHEMA&&p.format===SNAPSHOT_SCHEMA&&hex(p.closingFingerprint)&&safe(p.volumeCount)&&p.volumeCount>=1&&safe(p.rows)&&safe(p.databases)&&p.databases<=DATABASES.length&&safe(p.snapshotBytes)&&p.snapshotBytes>0&&typeof p.originalExportReceiptVerified==='boolean','RECU-MIGRATION');
 return Object.freeze({...p});
}
function checkProof(v,p){ck(v.format===SNAPSHOT_SCHEMA&&v.rows===p.rows&&v.databases===p.databases&&v.bytes===p.snapshotBytes&&v.volumeCount===p.volumeCount&&v.selectedFilesVerified===true&&v.exactGeneratedSetVerified===true&&v.temporaryRemoved===true&&v.candidateCreated===false&&v.liveRestorePerformed===false,'JEU-MIGRATION-DIFFERENT')}

// Use on the one existing phone: authenticate the selected saved archive without
// touching its live history. The old export receipt is transient in R32AN; if
// missing, do not claim cryptographic identity with the original generator.
export async function makeMigrationReceipt(files,password,o={}){
 guard(o);const set=input(files);let original=null;
 if(o.originalExportReceipt!=null){original=Object.freeze({...validateExportReceipt(o.originalExportReceipt)});ck(original.format===SNAPSHOT_SCHEMA,'FORMAT-V6-REQUIS');}
 const ordered=await orderBackupVolumes(set,password,options(o));
 const r=exportReceipt({volumeCount:ordered.volumeCount,closingFingerprint:await fingerprint(ordered.files.at(-1),()=>active(o.signal))});
 if(original)ck(original.volumeCount===r.volumeCount&&original.closingFingerprint===r.closingFingerprint,'RECU-EXPORT-DIFFERENT');
 const v=await verifySavedOriginVolumes(ordered.files,password,{...options(o),receipt:r});
 const receipt=validateMigrationReceipt({schema:MIGRATION_SCHEMA,format:SNAPSHOT_SCHEMA,volumeCount:r.volumeCount,closingFingerprint:r.closingFingerprint,rows:v.rows,databases:v.databases,snapshotBytes:v.bytes,originalExportReceiptVerified:original!==null});
 checkProof(v,receipt);ck(active(o.signal),'INTERROMPU');
 return {receipt,selectedSavedSetVerified:true,originExportIdentityVerified:original!==null,externalStorageVerified:false,candidateCreated:false,...flags()};
}
async function emptyTarget(o){
 const t=await inspectSecondProfileTarget({explicit:true,atRest:true,separateProfileDeclared:true,idleConfirmed:true,idb:o.idb,local:o.local,signal:o.signal});
 ck(t.empty,'CIBLE-NON-VIDE');return t;
}
// Only the future new phone, manually declared. No clearing of existing data.
// A portable receipt describes an exact selected encrypted set, not a signature.
export async function verifyMigrationTarget(files,password,portable,o={}){
 targetGuard(o);const p=validateMigrationReceipt(portable),set=input(files);
 await emptyTarget(o);
 const v=await verifySavedOriginVolumes(set,password,{...options(o),receipt:exportReceipt(p)});
 checkProof(v,p);await emptyTarget(o);ck(active(o.signal),'INTERROMPU');
 return {selectedSetMatchesReceipt:true,rows:p.rows,databases:p.databases,volumeCount:p.volumeCount,targetEmptyObserved:true,separatePhoneIndependentlyProven:false,candidateCreated:false,...flags()};
}
async function onlyStaging(o){
 const idb=o.idb??globalThis.indexedDB,local=o.local??globalThis.localStorage;
 ck(typeof idb?.databases==='function'&&local,'INVENTAIRE-CIBLE-INDISPONIBLE');const dbs=await idb.databases();
 ck(Array.isArray(dbs)&&dbs.length===1&&dbs[0].name===STAGING&&dbs[0].version===1&&local.length===0,'CIBLE-AVEC-DONNEES-EN-SERVICE');
}
// Restore only into the V6 isolated candidate on the declared future phone.
// Files must be stable encrypted copies; reauthenticate before and after copy.
export async function restoreMigrationCopy(files,password,portable,o={}){
 targetGuard(o);ck(o.isolatedCopyConfirmed===true,'CONFIRMATION-COPIE-ISOLEE');
 const p=validateMigrationReceipt(portable),set=input(files),locks=o.locks??globalThis.navigator?.locks;
 ck(typeof locks?.request==='function','VERROU-MIGRATION');
 return locks.request('cyclocoach-r33e-migration-copy-v1',{mode:'exclusive',ifAvailable:true},async lock=>{
  ck(lock,'MIGRATION-OCCUPEE');
  await verifyMigrationTarget(set,password,p,o);await emptyTarget(o);
  const proof=await restoreSelectedOriginVolumes(set,password,{...options(o),isolatedConfirmed:true});
  ck(proof.status==='VERIFIED'&&proof.format===SNAPSHOT_SCHEMA&&proof.rows===p.rows&&proof.databases===p.databases&&proof.verifiedAfterTemporaryRemoval&&proof.liveRestorePerformed===false,'COPIE-ISOLEE-INVALIDE');
  await onlyStaging(o);
  // A changed/mixed selection never yields a positive proof after copy. Any
  // candidate remains isolated and is not deleted automatically on refusal.
  const after=await verifySavedOriginVolumes(set,password,{...options(o),receipt:exportReceipt(p)});checkProof(after,p);
  await onlyStaging(o);ck(active(o.signal),'INTERROMPU');
  return {id:proof.id,rows:proof.rows,databases:proof.databases,receiptMatched:true,isolatedCopyVerified:true,temporaryRemoved:true,separatePhoneIndependentlyProven:false,restartVerified:false,...flags()};
 });
}
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
function openExisting(idb){
 return new Promise((ok,no)=>{const r=idb.open(STAGING);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('CANDIDAT-DISPARU'))};r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(Error('BASE-LECTURE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==1||[...db.objectStoreNames].join(',')!=='candidates,rows'){db.close();no(Error('CANDIDAT-SCHEMA'));return}db.onversionchange=()=>db.close();ok(db)}})
}
function read(db,table,method,key){
 return new Promise((ok,no)=>{const tx=db.transaction(table,'readonly'),r=tx.objectStore(table)[method](key);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error??Error('BASE-LECTURE'))})
}
// On a later opening of the declared new phone, verify all persisted rows
// against the SAME authenticated archive again. Caller may declare restart,
// but a page reload alone is not proof of process/device restart.
export async function rereadMigrationCopy(files,password,portable,id,o={}){
 targetGuard(o);ck(uuid(id),'CANDIDAT-INCONNU');const p=validateMigrationReceipt(portable),set=input(files),idb=o.idb??globalThis.indexedDB,locks=o.locks??globalThis.navigator?.locks;
 ck(typeof locks?.request==='function','VERROU-MIGRATION');
 return locks.request('cyclocoach-r33e-migration-copy-v1',{mode:'exclusive',ifAvailable:true},async lock=>{
  ck(lock,'MIGRATION-OCCUPEE');await onlyStaging(o);
  const ordered=await orderBackupVolumes(set,password,options(o));ck(ordered.volumeCount===p.volumeCount&&await fingerprint(ordered.files.at(-1),()=>active(o.signal))===p.closingFingerprint,'RECU-MIGRATION-DIFFERENT');
  const db=await openExisting(idb);
  try{
   const candidate=await read(db,'candidates','get',id);ck(candidate?.status==='VERIFIED'&&candidate.schema===SNAPSHOT_SCHEMA&&candidate.activationAuthorized===false&&candidate.liveRestorePerformed===false,'CANDIDAT-NON-VERIFIE');
   ck(await read(db,'candidates','count',undefined)===1,'CANDIDAT-NON-UNIQUE');
   ck(await read(db,'rows','count',undefined)===p.rows,'CANDIDAT-LIGNES');
   const result=await withVolumeSpool(async spool=>{
    const closing=await readBackupVolumes(ordered.files,password,{...options(o),onPart:(b,h)=>spool.append(b,h)});
    ck(closing.meta?.schema===SNAPSHOT_SCHEMA&&closing.meta.rows===p.rows&&closing.meta.databases===p.databases&&closing.meta.sourceByteComparison===true&&closing.meta.atomicAcrossDatabases===false&&closing.totalBytes===p.snapshotBytes,'CLOTURE-MIGRATION');
    const blob=await spool.finish(closing.totalBytes);let rows=0;
    const manifest=await parseSnapshot(blob,{signal:o.signal,idb,onManifest:async(m,raw)=>assertExactBlob(raw,encodeRecord(candidate.manifest),{active:()=>active(o.signal)}),onRecord:async(r,raw)=>{
     const saved=await read(db,'rows','get',[id,r.ordinal]);ck(saved?.ordinal===r.ordinal&&saved.database===r.database&&saved.store===r.store,'CANDIDAT-LIGNE');
     await assertExactBlob(raw,encodeRecord([saved.key,saved.value]),{active:()=>active(o.signal)});rows++;
    }});
    ck(rows===p.rows&&manifest.rowCount===p.rows&&manifest.databases.filter(d=>d.version!==null).length===p.databases,'CANDIDAT-LIGNES');
    return rows;
   },options(o));
   ck(result.temporaryRemoved&&result.result===p.rows,'RELECTURE-NETTOYAGE');
   const end=await read(db,'candidates','get',id);ck(end?.status==='VERIFIED'&&await read(db,'rows','count',undefined)===p.rows,'CANDIDAT-MODIFIE');
   await assertExactBlob(encodeRecord(candidate),encodeRecord(end),{active:()=>active(o.signal)});
   await onlyStaging(o);ck(active(o.signal),'INTERROMPU');
   return {allRowsVerified:result.result,manifestVerified:true,temporaryRemoved:true,restartDeclared:o.restartDeclared===true,restartIndependentlyProven:false,separatePhoneIndependentlyProven:false,...flags()};
  }finally{db.close()}
 });
}

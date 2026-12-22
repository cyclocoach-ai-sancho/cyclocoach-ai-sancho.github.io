// Advisory only, never prompts during a ride, creates backups, stores a
// passphrase, checks Drive remotely or changes a live database.
// An externally reselected/authenticated set is different from the
// user's declaration that two independent external media hold that set.
import {validateMigrationReceipt} from '../supplement/migration-v6-r33e.mjs';
export const defaultThresholds=Object.freeze({days:7,activities:3});
const safe=n=>Number.isSafeInteger(n)&&n>=0,hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const flags=()=>({externalStorageIndependentlyVerified:false,secretPersisted:false,backupCreated:false,restorationPerformed:false,activationAuthorized:false});
function inventory(rows){if(!Array.isArray(rows)||rows.some(x=>!x||typeof x.id!=='string'||!x.id||!hex(x.revision))||new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('INVENTORY');return new Map(rows.map(x=>[x.id,x.revision]))}
export function backupFreshness({nowMs,current,backup=null,thresholds=defaultThresholds,atRest=false}={}){
 if(!safe(nowMs)||!safe(thresholds.days)||thresholds.days<1||thresholds.days>365||!safe(thresholds.activities)||thresholds.activities<1||thresholds.activities>1000)throw Error('INPUT');
 const live=inventory(current);
 if(!backup)return {status:'NO-VERIFIED-EXPORT',ageDays:null,newOrChangedActivities:null,externalCopiesDeclared:0,reminder:atRest===true,...flags()};
 const r=validateMigrationReceipt(backup.receipt);
 if(!safe(backup.exportedAtMs)||backup.exportedAtMs>nowMs||!safe(backup.reselectedAtMs)||backup.reselectedAtMs<backup.exportedAtMs||backup.reselectedAtMs>nowMs)throw Error('BACKUP-CLOCK');
 // A declared export date and matched membership must be bound to the exact
 // receipt by a later adapter. An unbound inventory is never "up to date".
 const hasExact=backup.selectedSavedSetVerified===true&&r.originalExportReceiptVerified===true&&backup.inventoryBoundToReceipt===true&&backup.inventoryClosingFingerprint===r.closingFingerprint;
 const prior=backup.inventory===null||backup.inventory===undefined?null:inventory(backup.inventory);
 const bound=hasExact&&!!prior;
 const changed=bound?[...live].filter(([id,rev])=>prior.get(id)!==rev).length:null,removed=bound?[...prior.keys()].filter(id=>!live.has(id)).length:null;
 const ageDays=(nowMs-backup.exportedAtMs)/86400000;
 const locations=new Set();for(const c of backup.externalCopies??[]){if(c?.declaredExternal===true&&c.reselectedAuthenticated===true&&c.closingFingerprint===r.closingFingerprint&&typeof c.locationId==='string'&&c.locationId.length>0&&c.locationId.length<=120)locations.add(c.locationId)}
 const copies=locations.size;
 const status=!bound?'EXPORT-IDENTITY-OR-INVENTORY-UNKNOWN':ageDays>=thresholds.days||changed>=thresholds.activities||removed>0?'EXPORT-STALE':changed>0?'NEW-ACTIVITIES-SINCE-EXPORT':'NO-NEW-ACTIVITIES-OBSERVED';
 return {status,ageDays,newOrChangedActivities:changed,removedActivities:removed,externalCopiesDeclared:copies,twoIndependentCopiesDeclared:copies>=2,secretOutsidePhoneDeclared:backup.secretOutsidePhoneDeclared===true,reminder:atRest===true&&(status==='EXPORT-STALE'||status==='EXPORT-IDENTITY-OR-INVENTORY-UNKNOWN'||copies<2||backup.secretOutsidePhoneDeclared!==true),...flags()};
}

// R32AH: explicit, one-use ordinary backup review with field inventory
// present. No public activation, no generic filtered IDB adapter returned.
// The existing V6 writer/reader and recovery marker are unchanged.
import {assertFieldScope} from '../r32af/field-scope.mjs';
import {partitionFieldInventory} from '../r32ag/field-inventory.mjs';
import {readRecoveryMarker,RECOVERY_JOURNAL_DB} from '../../startup/recovery-gate-v1.mjs';
import {recoveryAwareSourceIdbV6} from '../../startup/recovery-source-v6.mjs';
import {DATABASES,LOCAL_KEYS} from '../../origin-backup/inventory-v6.mjs';
import {exportWithReceipt} from '../../origin-backup/saved-copy-v6.mjs';
import {confirmSecret} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {acquireRecorderLease} from '../r32t/browser-observations.mjs';
export const FIELD_SEPARATE_CONFIRMATION='SAUVEGARDE-HABITUELLE-SANS-ESSAIS-TERRAIN';
const ck=(b,m)=>{if(!b)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),active=s=>!s?.aborted;
const allowed=new Set(DATABASES.map(x=>x.name)),localAllowed=new Set(LOCAL_KEYS);
const sorted=xs=>xs.slice().sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).map(d=>({name:d.name,version:d.version}));
const flags=()=>({publicAccessAuthorized:false,activationAuthorized:false,navigationAuthorized:false,liveRestorePerformed:false,operationalAdmissionAuthorized:false});
// Keys only during review, not values. The ordinary V6 capture will read
// exclusively its existing allowlist of local settings under explicit consent.
function readKeys(storage){
 ck(storage&&typeof storage.key==='function'&&typeof storage.getItem==='function'&&Number.isSafeInteger(storage.length)&&storage.length>=0,'INVENTAIRE-LOCAL');
 const n=storage.length,keys=[];for(let i=0;i<n;i++){const k=storage.key(i);ck(typeof k==='string','INVENTAIRE-MODIFIE');keys.push(k)}
 ck(storage.length===n&&new Set(keys).size===keys.length,'INVENTAIRE-MODIFIE');return keys.sort()
}
export function createPartitionedOperationalBackup({explicit=false,idb=globalThis.indexedDB,storage=globalThis.localStorage,locks=globalThis.navigator?.locks,visible=()=>!globalThis.document?.hidden}={}){
 assertFieldScope();
 ck(explicit===true&&typeof idb?.databases==='function'&&typeof locks?.request==='function'&&storage&&typeof visible==='function','CONSENTEMENT');
 const reviews=new WeakMap();
 function guard(o){assertFieldScope();ck(o?.explicit===true&&o?.atRest===true&&visible()&&active(o.signal),'ACTION-A-L-ARRET')}
 async function state(o){
  guard(o);const marker=await readRecoveryMarker({explicit:true,idb,signal:o.signal});
  ck(marker===null||marker.state==='ADMITTED','RECOVERY-SOURCE-BLOQUEE');
  const raw=await idb.databases();ck(Array.isArray(raw)&&raw.filter(d=>d.name===RECOVERY_JOURNAL_DB).length===(marker===null?0:1),'RECOVERY-JOURNAL-MODIFIE');
  const databases=sorted(raw.filter(x=>x.name!==RECOVERY_JOURNAL_DB)),keys=readKeys(storage),partition=partitionFieldInventory(databases,keys);
  ck(same(marker,await readRecoveryMarker({explicit:true,idb,signal:o.signal})),'RECOVERY-JOURNAL-MODIFIE');
  guard(o);return {marker,databases,keys,partition}
 }
 function qualified(s){return !s.partition.operationalInventory.unknownDatabases.length&&!s.partition.operationalInventory.unknownLocalKeys.length}
 function sameState(a,b){
  ck(same(a.marker,b.marker),'RECOVERY-JOURNAL-MODIFIE');ck(same(a.databases,b.databases)&&same(a.keys,b.keys)&&same(a.partition.field,b.partition.field),'REVUE-INVENTAIRE-MODIFIEE');
  ck(qualified(b),'SOURCES-NON-QUALIFIEES')
 }
 async function review(o={}){
  guard(o);ck(o.idleConfirmed===true,'CONSENTEMENT-ARRET-AUTRES-ONGLETS');const release=await acquireRecorderLease(locks);
  try{
   const first=await state(o),second=await state(o);
   ck(same(first.marker,second.marker)&&same(first.databases,second.databases)&&same(first.keys,second.keys),'REVUE-INVENTAIRE-MODIFIEE');
   const p=second.partition,inv=p.operationalInventory,permitted=qualified(second);
   const result=Object.freeze({reviewId:crypto.randomUUID(),status:permitted?'REVIEW-READY':'REVIEW-BLOCKED',
    operationalDatabaseCount:inv.databases.filter(d=>d.version!==null).length,operationalLocalKeyCount:inv.localKeys.filter(d=>d.present).length,
    unknownOperationalDatabases:inv.unknownDatabases.length,unknownOperationalLocalKeys:inv.unknownLocalKeys.length,excludedFixtureCount:inv.excludedFixtureCount,
    fieldDatabaseCount:p.fieldDatabaseCount,fieldBackupSeparateRequired:p.fieldBackupSeparateRequired,fieldDataIncluded:false,
    fieldBackupCurrentVerified:false,explicitFieldConfirmationRequired:p.fieldBackupSeparateRequired,
    fieldBackupMessage:p.fieldBackupSeparateRequired?'Les essais terrain et leurs copies ne sont pas inclus. Leur sauvegarde distincte reste à vérifier.':'Aucune base de terrain reconnue dans cet inventaire.',
    operationalExportAuthorized:false,...flags()});
   if(permitted)reviews.set(result,second);return result
  }finally{release()}
 }
 // A new review is required on every export and consumed before attempting
 // work. The user's explicit choice does NOT assert the terrain archive is
 // current or externally saved. A separate verified terrain archive remains
 // its own task; allowing an ordinary backup avoids withholding that protection.
 async function* exportOrdinary(reviewResult,password,confirmation,o={}){
  guard(o);ck(o.idleConfirmed===true,'CONSENTEMENT-ARRET-AUTRES-ONGLETS');confirmSecret(password,confirmation);
  const pinned=reviews.get(reviewResult);ck(pinned,'REVUE-ABSENTE-OU-CONSOMMEE');
  ck(pinned.partition.fieldBackupSeparateRequired?o.fieldConfirmation===FIELD_SEPARATE_CONFIRMATION:o.fieldConfirmation==null,'CONFIRMATION-SAUVEGARDE-TERRAIN-SEPAREE');
  reviews.delete(reviewResult);const release=await acquireRecorderLease(locks);let iterator;
  try{
   sameState(pinned,await state(o));
   const recovery=await recoveryAwareSourceIdbV6({explicit:true,idb,signal:o.signal});sameState(pinned,await state(o));
   const fieldNames=new Set(pinned.partition.field.map(d=>d.name)),present=new Set(pinned.databases.filter(d=>allowed.has(d.name)).map(d=>d.name));
   const source=Object.freeze({
    async databases(){
     const current=await state(o);sameState(pinned,current);
     const all=await recovery.databases();ck(same(sorted(all),pinned.databases),'REVUE-INVENTAIRE-MODIFIEE');
     return all.filter(d=>!fieldNames.has(d.name))
    },
    open(name){guard(o);ck(allowed.has(name)&&present.has(name)&&!fieldNames.has(name),'SOURCE-HABITUELLE-NON-RECENSEE');return recovery.open(name)},
    cmp(a,b){guard(o);return recovery.cmp(a,b)}
   });
   const checkKeys=()=>{guard(o);ck(same(readKeys(storage),pinned.keys),'REVUE-REGLAGES-MODIFIEE')};
   const local=Object.freeze({
    get length(){checkKeys();return pinned.keys.length},key(i){checkKeys();return pinned.keys[i]??null},
    getItem(k){checkKeys();ck(localAllowed.has(k),'REGLAGE-NON-RECENSE');return storage.getItem(k)}
   });
   iterator=exportWithReceipt(password,confirmation,{explicit:true,idleConfirmed:true,idb:source,storage:local,signal:o.signal,volumeBytes:o.volumeBytes,progress:o.progress});
   for await(const v of iterator){
    guard(o);sameState(pinned,await state(o));
    yield {...v,ordinaryBackupOnly:true,fieldDatabaseCount:fieldNames.size,fieldRowsIncluded:false,
     fieldBackupSeparateRequired:fieldNames.size>0,fieldBackupCurrentVerified:false,downloadVerified:false,...flags()}
   }
  }finally{try{if(iterator)await iterator.return()}finally{release()}}
 }
 return Object.freeze({review,exportOrdinary,...flags()})
}

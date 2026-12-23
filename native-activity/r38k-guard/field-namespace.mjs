// Stable, explicitly non-operational field storage. No broad fixture prefix:
// field observations can eventually be real and must never be treated as
// disposable fabricated records. V6 production inventory must refuse these
// unknown physical names until an explicit, reviewed field-data policy exists.
import {assertFieldScope} from './field-scope.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING} from '../../origin-backup/inventory-v6.mjs';
import {RECOVERY_JOURNAL_DB} from '../../startup/recovery-gate-v1.mjs';
export const FIELD_PREFIX='ccai-r32af-field-v1-';
export const FIELD_DIRECTORY='ccai-r32af-field-v1';
const logicalToPhysical=new Map([[ACTIVITY_DB,'journal'],[REPORT_DB,'rapports'],[ROUTE_DB,'parcours'],[STAGING,'copie'],[RECOVERY_JOURNAL_DB,'recovery-marker']].map(([n,s])=>[n,FIELD_PREFIX+s]));
const physicalToLogical=new Map([...logicalToPhysical].map(([a,b])=>[b,a]));
const scopedLockNames=new Set(['cyclocoach-origin-restore-v1','cyclocoach-long-volume-spool-v1']);
const ck=(b,m)=>{if(!b)throw Error(m)};
export const emptyFieldSettings=Object.freeze({length:0,key:()=>null,getItem:()=>null});
const admittedIdbs=new WeakSet();
export function requireFieldIdb(idb){assertFieldScope();ck(admittedIdbs.has(idb),'BANQUE-TERRAIN-ADAPTATEUR-REQUIS');return idb}
export function createFieldNamespace({explicit=false}={}){
 const idb=globalThis.indexedDB,storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks;
 assertFieldScope();
 ck(explicit===true&&typeof idb?.databases==='function'&&typeof idb?.open==='function'&&typeof idb?.cmp==='function'&&typeof storage?.getDirectory==='function'&&typeof locks?.request==='function','BANQUE-TERRAIN-CAPACITES-OU-CONSENTEMENT');
 const active=()=>assertFieldScope();
 const mapped=Object.freeze({
  async databases(){
   active();const list=await idb.databases();active();
   // An unknown physical name inside this reserved prefix is a conflict,
   // not a disposable fixture or a silently ignored field record.
   ck(list.every(d=>!d.name.startsWith(FIELD_PREFIX)||physicalToLogical.has(d.name)),'BANQUE-TERRAIN-NOM-INCONNU');
   const field=list.filter(d=>physicalToLogical.has(d.name));
   ck(field.every(d=>d.version===1)&&new Set(field.map(d=>d.name)).size===field.length,'BANQUE-TERRAIN-VERSION');
   return field.map(d=>({name:physicalToLogical.get(d.name),version:d.version}))
  },
  open(name,version){
   active();ck(logicalToPhysical.has(name)&&(version===undefined||version===1),'BANQUE-TERRAIN-SOURCE-REFUSEE');
   const n=logicalToPhysical.get(name);return version===undefined?idb.open(n):idb.open(n,1)
  },
  cmp(a,b){active();return idb.cmp(a,b)}
 });
 // Only the field-specific directory can be returned. No production spool,
 // recursive removal, or namespace cleanup API is exposed.
 const fieldStorage=Object.freeze({async getDirectory(){active();const root=await storage.getDirectory();active();return root.getDirectoryHandle(FIELD_DIRECTORY,{create:true})}});
 const backupLocks=Object.freeze({request(name,options,callback){active();ck(scopedLockNames.has(name),'BANQUE-TERRAIN-VERROU-REFUSE');return locks.request(FIELD_PREFIX+name,options,callback)}});
 admittedIdbs.add(mapped);return Object.freeze({idb:mapped,storage:fieldStorage,backupLocks,settings:emptyFieldSettings,persistent:true,fieldOnly:true,productionWriterAuthorized:false,activationAuthorized:false,fieldTestAuthorized:true})
}

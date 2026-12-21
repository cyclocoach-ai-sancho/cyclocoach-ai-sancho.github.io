// R32S: V4 inventory, previous sources preserved; 32nd database is native activity.
// No database is created here. Both actual journal validation and backup are
// read-only; isolated R32R test DBs are expressly excluded.
import {DATABASES as OLD_DATABASES,LOCAL_KEYS,MAP_DB,MEMORY_DB,EXTENDED,classifyNames as oldClassify,readDatabase as oldRead,validateExtendedStoreSchemas as oldSchemas} from './inventory-v3.mjs';
import {ACTIVITY_DB,ACTIVITY_STORES,validateNativeActivityStoreSchemas,validateNativeActivityRows} from './native-activity-validation-v1.mjs';
export {LOCAL_KEYS,MAP_DB,MEMORY_DB,EXTENDED,ACTIVITY_DB};
export const STAGING='cyclocoach-r32s-restore-isolated-v4';
export const DATABASES=Object.freeze([...OLD_DATABASES,Object.freeze({name:ACTIVITY_DB,group:'activités natives GPS, mesures et analyses',stores:ACTIVITY_STORES})]);
const ck=(b,m)=>{if(!b)throw Error(m)},fixture=n=>/^ccai-native-activities-r32r-test-[a-z0-9-]{1,60}$/.test(n);
export function classifyNames(databases,keys){
 ck(Array.isArray(databases)&&databases.every(d=>typeof d?.name==='string'&&Number.isSafeInteger(d.version)&&d.version>0)&&new Set(databases.map(d=>d.name)).size===databases.length,'INVENTAIRE');
 const base=oldClassify(databases.filter(d=>d.name!==ACTIVITY_DB&&d.name!==STAGING&&!fixture(d.name)),keys),version=databases.find(d=>d.name===ACTIVITY_DB)?.version??null;
 return {...base,databases:[...base.databases,{...DATABASES.at(-1),version}],excludedFixtureCount:base.excludedFixtureCount+databases.filter(d=>fixture(d.name)).length};
}
export async function inspectOrigin({explicit=false,idb=globalThis.indexedDB,storage=globalThis.localStorage}={}){
 ck(explicit===true,'CONSENTEMENT');ck(typeof idb?.databases==='function'&&storage&&typeof storage.key==='function','INVENTAIRE-INDISPONIBLE');const dbs=await idb.databases(),keys=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);ck(typeof k==='string','INVENTAIRE-MODIFIE');keys.push(k)}return classifyNames(dbs,keys)
}
export function validateExtendedStoreSchemas(name,stores){if(name===ACTIVITY_DB)validateNativeActivityStoreSchemas(stores);else oldSchemas(name,stores)}
function openExisting(idb,version){
 ck(version===1,'BASE-VERSION-NON-QUALIFIEE');
 return new Promise((ok,no)=>{const r=idb.open(ACTIVITY_DB);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('BASE-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(Error('BASE-LECTURE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==version){db.close();no(Error('BASE-MODIFIEE'));return}db.onversionchange=()=>db.close();ok(db)}})
}
export async function readDatabase(idb,entry,{signal}={}){
 if(entry?.name!==ACTIVITY_DB)return oldRead(idb,entry);
 const db=await openExisting(idb,entry.version);let stores;
 try{
  ck(JSON.stringify([...db.objectStoreNames])===JSON.stringify(ACTIVITY_STORES),'ACTIVITY-STORE-SCHEMA');
  stores=await new Promise((ok,no)=>{
   const tx=db.transaction(ACTIVITY_STORES,'readonly'),result=[];let failure=null;tx.onabort=()=>no(failure??Error('BASE-TRANSACTION'));tx.oncomplete=()=>ok(result);
   try{for(const name of ACTIVITY_STORES){const s=tx.objectStore(name),rows=[],indexes=[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});result.push({name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes,rows});const cursor=s.openCursor();cursor.onsuccess=()=>{if(signal?.aborted){failure=Error('INTERROMPU');tx.abort();return}const c=cursor.result;if(c){rows.push([c.primaryKey,c.value]);c.continue()}}}validateNativeActivityStoreSchemas(result)}catch(e){failure=e;tx.abort()}
  })
 }finally{db.close()}
 await validateNativeActivityRows(stores,{signal});return stores;
}

// R32AC: explicitly inventory one additional DEVICE route-context source.
import {DATABASES as OLD_DATABASES,LOCAL_KEYS,MAP_DB,MEMORY_DB,EXTENDED,ACTIVITY_DB,REPORT_DB,classifyNames as oldClassify,readDatabase as oldRead,validateExtendedStoreSchemas as oldSchemas} from './inventory-v5.mjs';
import {ROUTE_DB,ROUTE_STORES,validateRouteContextStoreSchemas} from './route-context-validation-v1.mjs';
export {LOCAL_KEYS,MAP_DB,MEMORY_DB,EXTENDED,ACTIVITY_DB,REPORT_DB,ROUTE_DB};
export const STAGING='cyclocoach-r32ac-restore-isolated-v6';
export const DATABASES=Object.freeze([...OLD_DATABASES,Object.freeze({name:ROUTE_DB,group:'contextes parcours, GPX, plans et MNT originaux',stores:ROUTE_STORES})]);
const ck=(b,m)=>{if(!b)throw Error(m)},fixture=n=>/^ccai-native-route-r32ab-test-[a-z0-9-]{1,60}$/.test(n);
export function classifyNames(databases,keys){
 ck(Array.isArray(databases)&&databases.every(d=>typeof d?.name==='string'&&Number.isSafeInteger(d.version)&&d.version>0)&&new Set(databases.map(d=>d.name)).size===databases.length,'INVENTAIRE');
 const base=oldClassify(databases.filter(d=>d.name!==ROUTE_DB&&d.name!==STAGING&&!fixture(d.name)),keys),version=databases.find(d=>d.name===ROUTE_DB)?.version??null;
 return {...base,databases:[...base.databases,{...DATABASES.at(-1),version}],excludedFixtureCount:base.excludedFixtureCount+databases.filter(d=>fixture(d.name)).length}
}
export async function inspectOrigin({explicit=false,idb=globalThis.indexedDB,storage=globalThis.localStorage}={}){
 ck(explicit===true,'CONSENTEMENT');ck(typeof idb?.databases==='function'&&storage&&typeof storage.key==='function','INVENTAIRE-INDISPONIBLE');const dbs=await idb.databases(),keys=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);ck(typeof k==='string','INVENTAIRE-MODIFIE');keys.push(k)}return classifyNames(dbs,keys)
}
export function validateExtendedStoreSchemas(name,stores){if(name===ROUTE_DB)validateRouteContextStoreSchemas(stores);else oldSchemas(name,stores)}
function openExisting(idb,version){
 ck(version===1,'BASE-VERSION-NON-QUALIFIEE');
 return new Promise((ok,no)=>{const r=idb.open(ROUTE_DB);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('BASE-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(Error('BASE-LECTURE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==version){db.close();no(Error('BASE-MODIFIEE'));return}db.onversionchange=()=>db.close();ok(db)}})
}
// Cross-database semantic verification is done in snapshot-v6 with the exact
// native source rows from the SAME capture. This function only reads structure.
export async function readDatabase(idb,entry,{signal}={}){
 if(entry?.name!==ROUTE_DB)return oldRead(idb,entry,{signal});
 const db=await openExisting(idb,entry.version);
 try{
  ck(JSON.stringify([...db.objectStoreNames])===JSON.stringify(ROUTE_STORES),'ROUTE-CONTEXT-STORE');
  return await new Promise((ok,no)=>{const t=db.transaction(ROUTE_STORES,'readonly'),result=[];let failure=null;t.onabort=()=>no(failure??Error('BASE-TRANSACTION'));t.oncomplete=()=>ok(result);
   try{for(const name of ROUTE_STORES){const s=t.objectStore(name),rows=[],indexes=[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});result.push({name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes,rows});const cursor=s.openCursor();cursor.onsuccess=()=>{if(signal?.aborted){failure=Error('INTERROMPU');t.abort();return}const c=cursor.result;if(c){rows.push([c.primaryKey,c.value]);c.continue()}}}validateRouteContextStoreSchemas(result)}catch(e){failure=e;t.abort()}
  })
 }finally{db.close()}
}

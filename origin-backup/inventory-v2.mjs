// R29V — extended version, preserves the R29C1 inventory/decoder unchanged.
import {DATABASES as OLD_DATABASES,LOCAL_KEYS,classifyNames as oldClassify,readDatabase as oldRead} from './inventory-v1.mjs';
import {validateV4DatabaseRows} from './v4-backup-validation.mjs';
export {LOCAL_KEYS};
export const MAP_DB='cyclocoach-map-catalog-v4-v1',MEMORY_DB='cyclocoach-route-choice-memory-v4-v1',STAGING='cyclocoach-r29v-restore-isolated-v2';
const extra=(name,group,stores)=>Object.freeze({name,group,stores:Object.freeze(stores)});
export const EXTENDED=Object.freeze([extra(MAP_DB,'cartes V4',['revisions','metadata','payloads']),extra(MEMORY_DB,'propositions et choix V4',['footprints','proposals','events'])]);
export const DATABASES=Object.freeze([...OLD_DATABASES,...EXTENDED]);
const ck=(b,m)=>{if(!b)throw Error(m)};
const isExtra=n=>EXTENDED.some(d=>d.name===n),fixture=n=>/^(?:cyclocoach-map-catalog-v4-v1|cyclocoach-route-choice-memory-v4-v1)-fixture-[a-zA-Z0-9_-]{1,60}$/.test(n);
export function classifyNames(databases,keys){
 ck(Array.isArray(databases)&&databases.every(d=>typeof d?.name==='string'&&Number.isSafeInteger(d.version)&&d.version>0)&&new Set(databases.map(d=>d.name)).size===databases.length,'INVENTAIRE');
 const existing=new Map(databases.map(d=>[d.name,d.version])),base=oldClassify(databases.filter(d=>!isExtra(d.name)&&d.name!==STAGING&&!fixture(d.name)),keys);
 return {...base,databases:[...base.databases,...EXTENDED.map(d=>({...d,version:existing.get(d.name)??null}))],excludedFixtureCount:base.excludedFixtureCount+databases.filter(d=>fixture(d.name)).length}
}
export async function inspectOrigin({explicit=false,idb=globalThis.indexedDB,storage=globalThis.localStorage}={}){
 ck(explicit===true,'CONSENTEMENT');ck(typeof idb?.databases==='function'&&storage&&typeof storage.key==='function','INVENTAIRE-INDISPONIBLE');const dbs=await idb.databases(),keys=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);ck(typeof k==='string','INVENTAIRE-MODIFIE');keys.push(k)}return classifyNames(dbs,keys)
}
export function validateExtendedStoreSchemas(name,stores){
 if(!isExtra(name))return;
 const exp=EXTENDED.find(d=>d.name===name);ck(Array.isArray(stores)&&stores.length===exp.stores.length&&stores.every((s,i)=>s.name===exp.stores[i]&&s.keyPath===null&&s.autoIncrement===(name===MEMORY_DB&&s.name==='events')&&Array.isArray(s.indexes)&&s.indexes.length===0),'V4-STORE-SCHEMA')
}
function openExisting(idb,name,version){
 ck(isExtra(name)&&version===1,'BASE-VERSION-NON-QUALIFIEE');
 return new Promise((ok,no)=>{const r=idb.open(name);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('BASE-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(Error('BASE-LECTURE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==version){db.close();no(Error('BASE-MODIFIEE'));return}db.onversionchange=()=>db.close();ok(db)}})
}
export async function readDatabase(idb,entry){
 if(!isExtra(entry?.name))return oldRead(idb,entry);
 const expected=EXTENDED.find(d=>d.name===entry.name),db=await openExisting(idb,entry.name,entry.version);
 let stores;
 try{
  ck(JSON.stringify([...db.objectStoreNames].sort())===JSON.stringify([...expected.stores].sort()),'BASE-SCHEMA-INCONNU');
  stores=await new Promise((ok,no)=>{
   const tx=db.transaction(expected.stores,'readonly'),result=[];let failure=null;tx.onabort=()=>no(failure??Error('BASE-TRANSACTION'));tx.oncomplete=()=>ok(result);
   try{for(const name of expected.stores){const s=tx.objectStore(name),rows=[],indexes=[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});result.push({name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes,rows});const cursor=s.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){rows.push([c.primaryKey,c.value]);c.continue()}}}validateExtendedStoreSchemas(entry.name,result)}catch(e){failure=e;tx.abort()}
  })
 }finally{db.close()}
 await validateV4DatabaseRows(entry.name,stores);return stores
}

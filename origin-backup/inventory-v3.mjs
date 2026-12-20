// Same source inventory as V2; exclude all prior isolated candidates and this version's staging.
import {classifyNames as oldClassify} from './inventory-v2.mjs';
export {DATABASES,LOCAL_KEYS,MAP_DB,MEMORY_DB,EXTENDED,readDatabase,validateExtendedStoreSchemas} from './inventory-v2.mjs';
export const STAGING='cyclocoach-r29w-restore-isolated-v3';
const ck=(b,m)=>{if(!b)throw Error(m)};
export function classifyNames(databases,keys){
 ck(Array.isArray(databases)&&databases.every(d=>typeof d?.name==='string'&&Number.isSafeInteger(d.version)&&d.version>0)&&new Set(databases.map(d=>d.name)).size===databases.length,'INVENTAIRE');
 return oldClassify(databases.filter(d=>d.name!==STAGING),keys)
}
export async function inspectOrigin({explicit=false,idb=globalThis.indexedDB,storage=globalThis.localStorage}={}){
 ck(explicit===true,'CONSENTEMENT');ck(typeof idb?.databases==='function'&&storage&&typeof storage.key==='function','INVENTAIRE-INDISPONIBLE');const dbs=await idb.databases(),keys=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);ck(typeof k==='string','INVENTAIRE-MODIFIE');keys.push(k)}return classifyNames(dbs,keys)
}

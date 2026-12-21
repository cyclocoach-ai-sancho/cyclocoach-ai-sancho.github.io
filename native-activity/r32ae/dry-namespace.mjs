// Only fabricated data in a new random namespace. No source database opens,
// no source localStorage enumeration, no real OPFS spool or recovery marker.
import {assertDryScope} from './dry-scope.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING} from '../../origin-backup/inventory-v6.mjs';
const suffixes=new Map([[ACTIVITY_DB,'journal'],[REPORT_DB,'rapports'],[ROUTE_DB,'parcours'],[STAGING,'copie']]);
export const PREFIX='cc-origin-r21q-r32ae-';
const rootName='cc-origin-r21q-r32ae-dry-v1',ck=(b,m)=>{if(!b)throw Error(m)};
const request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('IDB'));r.onblocked=()=>no(Error('BANQUE-OCCUPEE'))});
const missing=e=>e?.name==='NotFoundError';
export const emptyLocalStorage=Object.freeze({length:0,key:()=>null,getItem:()=>null});
export async function createDryNamespace({explicit=false,idb=globalThis.indexedDB,storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks}={}){
 assertDryScope();ck(explicit===true&&typeof idb?.databases==='function'&&typeof storage?.getDirectory==='function'&&typeof locks?.request==='function','CAPACITES-INDISPONIBLES');
 const run=crypto.randomUUID(),prefix=PREFIX+run+'-',nameMap=new Map([...suffixes].map(([logical,suffix])=>[logical,prefix+suffix])),reverse=new Map([...nameMap].map(([a,b])=>[b,a]));
 ck(!(await idb.databases()).some(x=>reverse.has(x.name)),'BANQUE-COLLISION');
 const root=await storage.getDirectory(),parent=await root.getDirectoryHandle(rootName,{create:true});
 try{await parent.getDirectoryHandle(run);throw Error('BANQUE-COLLISION')}catch(e){if(!missing(e))throw e}
 const dir=await parent.getDirectoryHandle(run,{create:true});let closed=false;
 const active=()=>{assertDryScope();ck(!closed,'BANQUE-FERMEE')};
 const scopedIdb=Object.freeze({
  async databases(){active();return (await idb.databases()).filter(x=>reverse.has(x.name)).map(x=>({name:reverse.get(x.name),version:x.version}))},
  open(logical,version){active();ck(nameMap.has(logical),'BANQUE-SOURCE-REFUSEE');const name=nameMap.get(logical);return version===undefined?idb.open(name):idb.open(name,version)},
  cmp(a,b){active();return idb.cmp(a,b)}
 });
 const scopedStorage=Object.freeze({getDirectory:async()=>{active();return dir}});
 const scopedLocks=Object.freeze({request(name,options,callback){active();ck(['cyclocoach-origin-restore-v1','cyclocoach-long-volume-spool-v1'].includes(name),'BANQUE-VERROU-REFUSE');return locks.request(prefix+name,options,callback)}});
 async function cleanup(){
  active();closed=true;
  // Only precisely named, randomly allocated synthetic databases. Never a
  // broad prefix deletion; a crashed previous run remains isolated.
  for(const n of nameMap.values())if((await idb.databases()).some(x=>x.name===n))await request(idb.deleteDatabase(n));
  ck(!(await idb.databases()).some(x=>reverse.has(x.name)),'BANQUE-NETTOYAGE');
  // Do not recursively remove any unexpected file or directory.
  for await(const [n,h] of dir.entries()){
   ck(n==='cyclocoach-volume-spool-v1'&&h.kind==='directory','BANQUE-OPFS-RESIDUEL');
   for await(const _ of h.entries())throw Error('BANQUE-OPFS-RESIDUEL');
   await dir.removeEntry(n)
  }
  await parent.removeEntry(run);try{await parent.getDirectoryHandle(run);throw Error('BANQUE-OPFS-RESIDUEL')}catch(e){if(!missing(e))throw e}
  return {syntheticDatabasesRemoved:true,syntheticTemporaryRemoved:true,liveRestorePerformed:false}
 }
 return Object.freeze({idb:scopedIdb,storage:scopedStorage,locks:scopedLocks,cleanup,syntheticOnly:true})
}

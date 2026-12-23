// R32AN field-coordinate writer: common recorder lease, field namespace capability only.
import {assertFieldScope as assertBankScope,PUBLIC_ORIGIN} from './field-scope.mjs';
import {requireFieldIdb} from './field-namespace.mjs';
import {acquireRecorderLease} from '../r32t/browser-observations.mjs';
import {createNativeActivityDeviceBank} from './device-store-bank.mjs';
import {ROUTE_DB,ROUTE_STORES,validateRouteContextStoreSchemas} from '../../origin-backup/route-context-validation-v1.mjs';
import {makeDeviceReservation,terrainOriginalRow,inspectTerrainRow,verifyDeviceReservation} from '../r32ac/device-context.mjs';
import {validId} from '../r32r/journal.mjs';
import {parseGPX} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error??Error('REQUEST'))});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error??Error('ABORT'));t.onerror=()=>{}});
const bytesEqual=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
function sameTerrain(a,b){return a?.schema===b.schema&&a.originalManifestSha===b.originalManifestSha&&bytesEqual(a.manifestBytes,b.manifestBytes)&&Array.isArray(a.tiles)&&a.tiles.length===b.tiles.length&&b.tiles.every(x=>{const y=a.tiles.find(t=>t.name===x.name);return y&&bytesEqual(y.bytes,x.bytes)})}
const routeStores=new WeakMap();
export function requireFieldRouteStore(store,idb){assertBankScope();ck(routeStores.has(store)&&(idb===undefined||routeStores.get(store).idb===idb),'BANQUE-TERRAIN-JOURNAL-REQUIS');return routeStores.get(store)}
const defaultBeforeStart=async()=>{},defaultVisible=()=>!globalThis.document?.hidden;
export function createRouteContextDeviceBank({explicit=false,idb,keyRange=globalThis.IDBKeyRange,locks=globalThis.navigator?.locks,beforeStart=defaultBeforeStart,visible=defaultVisible}={}){
 assertBankScope();requireFieldIdb(idb);if(globalThis.location?.origin===PUBLIC_ORIGIN)ck(locks===globalThis.navigator?.locks&&keyRange===globalThis.IDBKeyRange&&beforeStart===defaultBeforeStart&&visible===defaultVisible,'BANQUE-TERRAIN-PARAMETRES-PUBLICS');ck(explicit===true&&keyRange&&typeof beforeStart==='function','BANC-LOCAL-UNIQUEMENT');
 let held=false,acquiring=false,choice=null,starting=false,armed=false;const pins=new Map();const native=createNativeActivityDeviceBank({explicit:true,idb,keyRange,writeGuard:leaseHeld});
 function leaseHeld(){assertBankScope();ck(held,'BAIL-ENREGISTREUR-REQUIS')}
 async function acquire(){
  assertBankScope();ck(!held&&!acquiring,'AUTRE-SESSION');acquiring=true;
  try{const release=await acquireRecorderLease(locks);held=true;let released=false;return ()=>{if(released)return;released=true;held=false;release()}}
  finally{acquiring=false}
 }
 function choose(token=null,terrainToken=null){assertBankScope();ck(!held&&!starting,'CHOIX-VERROUILLE');ck(token!==null||terrainToken===null,'CHOIX');choice=token===null?null:{token,terrainToken};armed=true}
 async function transaction(mode,fn,create=false){
  assertBankScope();if(mode==='readwrite')leaseHeld();
  const r=idb.open(ROUTE_DB,1);let absent=false;r.onupgradeneeded=()=>{if(!create||r.result.objectStoreNames.length){absent=true;r.transaction.abort()}else for(const n of ROUTE_STORES)r.result.createObjectStore(n)};
  const db=await req(r).catch(e=>{if(absent)throw Error('DATABASE-ABSENT');throw e});
  try{ck(db.version===1&&JSON.stringify([...db.objectStoreNames])===JSON.stringify(ROUTE_STORES),'ROUTE-CONTEXT-STORE');const tx=mode==='readwrite'?db.transaction(ROUTE_STORES,mode,{durability:'strict'}):db.transaction(ROUTE_STORES,mode),finished=done(tx);finished.catch(()=>{});
   try{validateRouteContextStoreSchemas(ROUTE_STORES.map(name=>{const s=tx.objectStore(name);return {name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes:[...s.indexNames]}}));const result=await fn(tx);await finished;return result}catch(e){try{tx.abort()}catch{}await finished.catch(()=>{});throw e}
  }finally{db.close()}
 }
 const absent=e=>{if(e.message==='DATABASE-ABSENT')return null;throw e};
 async function listNative(){return (await native.list().catch(absent))??[]}
 async function getRecord(id){
  ck(validId(id),'IDENTITY');return transaction('readonly',async t=>{const r=await req(t.objectStore('reservations').get(id));if(r===undefined)return null;ck(r?.binding?.activityId===id,'ROUTE-CONTEXT-KEY');const key=r.binding.terrainKey,terrainRow=key===null?null:await req(t.objectStore('terrains').get(key));return {r,terrainRow}}).catch(absent)
 }
 async function checked(id,{signal}={}){
  const pair=await getRecord(id);if(!pair)return null;
  const {r,terrainRow}=pair,key=r.binding.terrainKey;const opened=key===null?null:await inspectTerrainRow(key,terrainRow,{signal});
  const v=await verifyDeviceReservation(r,{explicit:true,terrainSource:opened?{key,terrain:opened.terrain}:null,signal});
  const selected=r.artifacts.find(x=>x.id===v.selectedId);ck(selected,'ROUTE-CHOIX');
  const selectedGeometry=selected.source==='imported'?parseGPX(selected.bytes).items[selected.itemIndex]:{type:'trace',segments:selected.record.trace.segments.map(s=>s.map(p=>({lat:p.lat,lon:p.lon,ele:null})))};
  return {...v,selectedGeometry}
 }
 function checkStart(context,saved){ck(saved?.verified===true&&saved.header?.id===context.binding.activityId&&saved.header.provenance==='DEVICE'&&saved.header.startAt===context.binding.startAt&&saved.rows[0]?.digest===context.binding.expectedStartDigest,'ROUTE-START-CONFLICT')}
 async function checkExisting(id,saved,options){const context=await checked(id,options);if(pins.has(id))ck(context?.binding.contextDigest===pins.get(id),'ROUTE-CONTEXT-CHANGED');if(context&&saved){checkStart(context,saved);pins.set(id,context.binding.contextDigest)}return context}
 async function reserve(token,terrainToken,id,at){
  leaseHeld();ck(visible(),'ACTION-A-L-ARRET');const r=await makeDeviceReservation(token,{explicit:true,activityId:id,startAt:at,terrainToken}),terrain=terrainToken?terrainOriginalRow(terrainToken):null;
  ck(!(await listNative()).some(h=>h.id===id||h.status!=='STOPPED'),'ACTIVITY-EXISTS-OR-UNCLOSED');leaseHeld();ck(visible(),'ACTION-A-L-ARRET');
  await transaction('readwrite',async t=>{
   const s=t.objectStore('reservations'),m=t.objectStore('terrains');ck(await req(s.get(id))===undefined,'RESERVATION-EXISTS');
   if(terrain){const key=r.binding.terrainKey,prior=await req(m.get(key));if(prior===undefined)await req(m.add(terrain,key));else ck(sameTerrain(prior,terrain),'ROUTE-MNT-CONFLICT')}
   await req(s.add(r,id))
  },true);
  const c=await checked(id);ck(c&&c.binding.contextDigest===r.binding.contextDigest&&c.binding.expectedStartDigest===r.binding.expectedStartDigest,'RESERVATION-READBACK');return c
 }
 async function start({at,id=crypto.randomUUID()}={}){
  leaseHeld();ck(armed&&!starting&&visible()&&validId(id),'START-STATE');starting=true;const prepared=choice;choice=null;armed=false;let c=null;
  try{
   ck(!(await listNative()).some(h=>h.id===id||h.status!=='STOPPED'),'ACTIVITY-EXISTS-OR-UNCLOSED');ck(!await getRecord(id),'RESERVATION-EXISTS');
   if(prepared)c=await reserve(prepared.token,prepared.terrainToken,id,at);
   await beforeStart({id,contextReserved:!!c});leaseHeld();ck(visible(),'ACTION-A-L-ARRET');
   const saved=await native.start({id,at});if(c){checkStart(c,saved);pins.set(id,c.binding.contextDigest)}return {...saved,observationBinding:c?{contextDigest:c.binding.contextDigest}:null}
  }finally{starting=false}
 }
 async function read(id){const saved=await native.read(id);await checkExisting(id,saved);return saved}
 async function context(id,{signal}={}){
  const v=await checked(id,{signal});if(pins.has(id))ck(v?.binding.contextDigest===pins.get(id),'ROUTE-CONTEXT-CHANGED');if(!v)return null;const h=(await listNative()).find(x=>x.id===id);
  if(!h)return {...v,status:'RESERVED-NOT-STARTED',actualActivityCreated:false};
  const saved=await native.read(id);checkStart(v,saved);return {...v,status:saved.header.status,sourceHead:saved.header.head,actualActivityCreated:true}
 }
 async function listReservations(){
  const ids=(await transaction('readonly',t=>req(t.objectStore('reservations').getAllKeys())).catch(absent))??[];
  const result=[];for(const id of ids){const v=await context(id);ck(v,'RESERVATION-ABSENTE');result.push({id,status:v.status,actualActivityCreated:v.actualActivityCreated,mode:v.mode})}return result
 }
 // No heavy TIFF/GPX replay on each one-second SAMPLE. The recorder owns the
 // common lease; START, reopen/recovery and STOP revalidate exact sources.
 async function append(id,args){leaseHeld();return native.append(id,args)}
 async function recover(id,args){leaseHeld();await read(id);return native.recover(id,args)}
 async function finish(id,args){leaseHeld();const saved=await native.finish(id,args);await checkExisting(id,saved);return saved}
 async function analyzeSaved(id){leaseHeld();const saved=await native.analyzeSaved(id);await checkExisting(id,saved);return saved}
 const store=Object.freeze({start,read,append,recover,finish,analyzeSaved,list:native.list,deviceBankOnly:true,activationAuthorized:false});
 routeStores.set(store,Object.freeze({idb,leaseHeld}));return Object.freeze({acquire,choose,store,context,listReservations,deviceBankOnly:true,activationAuthorized:false})
}

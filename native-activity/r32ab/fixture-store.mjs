// Separate isolated databases, intentionally outside the production V5
// inventory. A crash between reservation and START leaves a visible orphan,
// not a ride or an automatic restart. Only this fixture API starts a bound ride.
import {assertBankScope} from '../r32u/bank-scope.mjs';
import {createNativeActivityFixture} from '../r32r/store.mjs';
import {validId} from '../r32r/journal.mjs';
import {makeReservation,verifyReservation,verifyBoundJournal} from './context.mjs';
import {compareBoundActivity} from './comparison.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error??Error('REQUEST'))});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error??Error('ABORT'));t.onerror=()=>{}});
export function createRouteContextFixture({explicit=false,suffix}={}){
 assertBankScope();ck(explicit===true&&typeof suffix==='string'&&/^[a-z0-9-]{1,60}$/.test(suffix),'FIXTURE-ONLY');
 const name='ccai-native-route-r32ab-test-'+suffix,native=createNativeActivityFixture({explicit:true,dbName:'ccai-native-activities-r32r-test-'+suffix});
 async function transaction(mode,fn,create=false){
  const r=indexedDB.open(name,1);let absent=false;r.onupgradeneeded=()=>{if(!create||r.result.objectStoreNames.length){absent=true;r.transaction.abort()}else r.result.createObjectStore('reservations')};
  const db=await req(r).catch(e=>{if(absent)throw Error('DATABASE-ABSENT');throw e});
  try{ck(db.objectStoreNames.length===1&&db.objectStoreNames.contains('reservations'),'STORE-SCHEMA');
   const tx=mode==='readwrite'?db.transaction('reservations',mode,{durability:'strict'}):db.transaction('reservations',mode),finished=done(tx);finished.catch(()=>{});
   try{const store=tx.objectStore('reservations');ck(store.keyPath===null&&!store.autoIncrement,'STORE-SCHEMA');const result=await fn(store);await finished;return result}catch(e){try{tx.abort()}catch{}await finished.catch(()=>{});throw e}
  }finally{db.close()}
 }
 const missing=e=>{if(e.message==='DATABASE-ABSENT')return [];throw e};
 async function get(id){ck(validId(id),'IDENTITY');const record=await transaction('readonly',s=>req(s.get(id)));ck(record?.binding?.activityId===id,'RESERVATION-ABSENTE');return record}
 async function nativeRead(id){const headers=await native.list().catch(missing);return headers.some(h=>h.id===id)?native.read(id):null}
 async function reserve(token,{activityId,startAt,terrain=null,explicitTerrain=false,signal}={}){
  const record=await makeReservation(token,{explicit:true,activityId,startAt}),options={explicit:true,terrain,explicitTerrain,signal};
  const verified=await verifyReservation(record,options);ck(verified.selectionReplayed===true,'RESERVATION-REPLAY-REQUIRED');ck(!await nativeRead(activityId),'ACTIVITY-EXISTS');
  // No overwrite, even identical: an interrupted operation needs review.
  await transaction('readwrite',s=>req(s.add(record,activityId)),true);
  const reopened=await get(activityId);ck(reopened.bindingDigest===record.bindingDigest,'RESERVATION-READBACK');await verifyReservation(reopened,options);
  return {status:'RESERVED-NOT-STARTED',activityId,bindingDigest:record.bindingDigest,actualActivityCreated:false}
 }
 async function startWithContext(token,{activityId,startAt,...options}={}){
  const reservation=await reserve(token,{activityId,startAt,...options});
  ck(!await nativeRead(activityId),'ACTIVITY-EXISTS');
  const saved=await native.start({id:activityId,at:startAt});
  const context=await verifyReservation(await get(activityId),{...options,explicit:true});await verifyBoundJournal(context,saved);
  return {reservation,saved,fixtureOnly:true}
 }
 async function read(id,options={}){
  const record=await get(id),context=await verifyReservation(record,{...options,explicit:true}),saved=await nativeRead(id);
  if(!saved)return {status:'RESERVED-NOT-STARTED',activityId:id,context,actualActivityCreated:false};
  await verifyBoundJournal(context,saved);return {status:saved.header.status,activityId:id,context,saved,actualActivityCreated:true}
 }
 async function list(){
  const rows=await transaction('readonly',async s=>{const [keys,records]=await Promise.all([req(s.getAllKeys()),req(s.getAll())]);ck(records.every((r,i)=>r.binding?.activityId===keys[i]),'RESERVATION-KEY');return keys}).catch(missing);
  const result=[];for(const id of rows){const r=await read(id);result.push({activityId:id,status:r.status,actualActivityCreated:r.actualActivityCreated})}return result
 }
 async function append(id,args){const v=await read(id);ck(v.actualActivityCreated,'ACTIVITY-NOT-STARTED');return native.append(id,args)}
 async function finish(id,args){const v=await read(id);ck(v.actualActivityCreated,'ACTIVITY-NOT-STARTED');return native.finish(id,args)}
 async function compare(id,options={}){const record=await get(id),saved=await nativeRead(id);ck(saved,'ACTIVITY-NOT-STARTED');return compareBoundActivity(record,saved,{...options,explicit:true})}
 return Object.freeze({reserve,startWithContext,read,list,append,finish,compare,fixtureOnly:true,activationAuthorized:false})
}

// V6: semantic verification across the exact native journal and context
// rows. Orphan reservation is valid evidence of a not-started operation, not
// a completed ride. A mismatched START is corruption, never an orphan.
import {validId,validDigest} from '../native-activity/r32r/journal.mjs';
import {validateNativeActivityRows} from './native-activity-validation-v1.mjs';
import {inspectTerrainRow,verifyDeviceReservation,validateDeviceReservationShape} from '../native-activity/r32ac/device-context.mjs';
export const ROUTE_DB='cyclocoach-native-route-context-v1';
export const ROUTE_STORES=Object.freeze(['reservations','terrains']);
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>ck(!s?.aborted,'INTERROMPU');
export function validateRouteContextStoreSchemas(stores){
 ck(Array.isArray(stores)&&stores.length===2&&stores.every((s,i)=>s.name===ROUTE_STORES[i]&&s.keyPath===null&&s.autoIncrement===false&&Array.isArray(s.indexes)&&s.indexes.length===0),'ROUTE-CONTEXT-STORE')
}
export async function validateRouteContextRows(nativeStores,stores,{signal}={}){
 active(signal);ck(Array.isArray(stores)&&stores.length===2&&stores.every((s,i)=>s.name===ROUTE_STORES[i]&&Array.isArray(s.rows)),'ROUTE-CONTEXT-STORES');
 const native=await validateNativeActivityRows(nativeStores,{signal}),headers=new Map(nativeStores[2].rows),starts=new Map(nativeStores[1].rows.filter(([k])=>k[1]===0).map(([k,r])=>[k[0],r])),groups=new Map(),ids=new Set(),terrainRows=new Map(),pending=[],linked=[];
 for(const e of stores[1].rows){active(signal);ck(Array.isArray(e)&&e.length===2&&validDigest(e[0])&&!terrainRows.has(e[0]),'ROUTE-MNT-KEY');terrainRows.set(e[0],e[1])}
 for(const e of stores[0].rows){
  active(signal);ck(Array.isArray(e)&&e.length===2&&validId(e[0])&&!ids.has(e[0])&&e[1]?.binding?.activityId===e[0],'ROUTE-CONTEXT-KEY');
  const [id,r]=e;validateDeviceReservationShape(r);const key=r.binding.terrainKey;ck(key===null||terrainRows.has(key),'ROUTE-MNT-ABSENT');ids.add(id);if(!groups.has(key))groups.set(key,[]);groups.get(key).push([id,r])
 }
 // Verify each set once, sequentially (raw snapshot rows are still materialized).
 // Keep unused complete terrain sets: they can be independently prepared.
 for(const key of [null,...terrainRows.keys()]){
  active(signal);const opened=key===null?null:await inspectTerrainRow(key,terrainRows.get(key),{signal}),terrainSource=opened?{key,terrain:opened.terrain}:null;
  for(const [id,r] of groups.get(key)??[]){
   active(signal);const v=await verifyDeviceReservation(r,{explicit:true,terrainSource,signal}),h=headers.get(id),start=starts.get(id);
   if(!h){ck(!start,'ROUTE-START-ORPHAN');pending.push({id,status:'RESERVED-NOT-STARTED',contextDigest:v.binding.contextDigest});continue}
   ck(h.startAt===v.binding.startAt&&start?.digest===v.binding.expectedStartDigest&&start.event.provenance==='DEVICE','ROUTE-START-CONFLICT');
   linked.push({id,status:h.status,sourceHead:h.head,contextDigest:v.binding.contextDigest,mode:v.mode})
  }
 }
 active(signal);return {summary:{activities:native.activities,reservations:ids.size,pendingReservations:pending.length,linkedActivities:linked.length,linkedStopped:linked.filter(x=>x.status==='STOPPED').length,unboundActivities:native.activities-linked.length,terrainSets:terrainRows.size,referencedTerrainSets:[...groups.keys()].filter(k=>k!==null).length,allSelectionsReplayed:true,liveRestorePerformed:false,activationAuthorized:false},pending,linked}
}

// Whole-database semantic validation of the future native activity store. Only
// DEVICE journals belong to this allowlisted personal database; no test journal.
import {validId,verifyJournal} from '../native-activity/r32r/journal.mjs';
import {analyzeNativeActivity} from '../native-activity/r32r/analysis.mjs';
export const ACTIVITY_DB='cyclocoach-native-activities-v1';
export const ACTIVITY_STORES=Object.freeze(['analyses','events','sessions']);
const ck=(b,m)=>{if(!b)throw Error(m)};
const equal=(a,b)=>a===b||!!(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])));
export function validateNativeActivityStoreSchemas(stores){
 ck(Array.isArray(stores)&&stores.length===3&&stores.every((s,i)=>s.name===ACTIVITY_STORES[i]&&s.keyPath===null&&s.autoIncrement===false&&Array.isArray(s.indexes)&&s.indexes.length===0),'ACTIVITY-STORE-SCHEMA');
}
export async function validateNativeActivityRows(stores,{signal}={}){
 const active=()=>ck(!signal?.aborted,'INTERROMPU');
 active();ck(Array.isArray(stores)&&stores.length===3&&stores.every((s,i)=>s.name===ACTIVITY_STORES[i]&&Array.isArray(s.rows)),'ACTIVITY-STORES');
 const [analysis,events,sessions]=stores.map(s=>s.rows),byId=new Map(),reports=new Map();
 for(const entry of sessions){
  active();ck(Array.isArray(entry)&&entry.length===2,'ACTIVITY-SESSION-ROW');
  const [id,h]=entry;ck(validId(id)&&h?.id===id&&h.provenance==='DEVICE'&&!byId.has(id),'ACTIVITY-SESSION-KEY');byId.set(id,{header:h,rows:[]});
 }
 for(const entry of events){
  active();ck(Array.isArray(entry)&&entry.length===2,'ACTIVITY-EVENT-ROW');
  const [key,row]=entry;ck(Array.isArray(key)&&key.length===2&&validId(key[0])&&Number.isSafeInteger(key[1])&&key[1]>=0&&row?.id===key[0]&&row.seq===key[1],'ACTIVITY-EVENT-KEY');
  const item=byId.get(key[0]);ck(item&&item.rows.length===key[1],'ACTIVITY-EVENT-ORPHAN-OR-ORDER');item.rows.push(row);
 }
 for(const entry of analysis){
  active();ck(Array.isArray(entry)&&entry.length===2,'ACTIVITY-ANALYSIS-ROW');
  const [id,a]=entry;ck(validId(id)&&a?.id===id&&byId.has(id)&&!reports.has(id),'ACTIVITY-ANALYSIS-KEY');reports.set(id,a);
 }
 let stopped=0,pending=0,unclosed=0;
 for(const [id,item] of byId){
  active();const v=await verifyJournal(item.header,item.rows);active();
  if(v.header.status==='STOPPED'){
   stopped++;if(reports.has(id)){const computed=await analyzeNativeActivity(v.header,v.rows);ck(equal(reports.get(id),computed),'ACTIVITY-ANALYSIS-MISMATCH')}else pending++;
  }else{unclosed++;ck(!reports.has(id),'ACTIVITY-ANALYSIS-BEFORE-STOP')}
 }
 active();return {activities:byId.size,stopped,pendingAnalysis:pending,unclosed,events:events.length,analysisRows:analysis.length,activationAuthorized:false};
}

// R32X: V5 cross-source integrity. No source mutation, no new activity from FIT.
import {validId,validDigest} from '../native-activity/r32r/journal.mjs';
import {validateNativeActivityRows} from './native-activity-validation-v1.mjs';
import {inspectFitOriginal} from '../native-activity/r32w/fit-reconciliation.mjs';
import {analyzeSavedCoachReport} from '../native-activity/r32w/report.mjs';
export const REPORT_DB='cyclocoach-native-coach-reports-v1';
export const REPORT_STORES=Object.freeze(['fits','reports']);
export const FIT_ROW='CCAI-native-fit-original-v1',REPORT_ROW='CCAI-native-report-device-row-v1';
const ck=(b,m)=>{if(!b)throw Error(m)},keys=(x,a)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
// Exact comparison (unlike JSON, null is NOT equal to NaN/undefined).
export function exactReport(a,b,depth=0){
 if(Object.is(a,b))return true;if(depth>128||!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
 if(!(Array.isArray(a)||Object.getPrototypeOf(a)===Object.prototype))return false;
 const k=Object.keys(a),l=Object.keys(b);return k.length===l.length&&(!Array.isArray(a)||a.length===b.length)&&k.every(x=>Object.hasOwn(b,x)&&exactReport(a[x],b[x],depth+1))
}
export function validateCoachReportStoreSchemas(stores){
 ck(Array.isArray(stores)&&stores.length===2&&stores.every((s,i)=>s.name===REPORT_STORES[i]&&s.keyPath===null&&s.autoIncrement===false&&Array.isArray(s.indexes)),'COACH-REPORT-STORE');
 ck(stores[0].indexes.length===0&&stores[1].indexes.length===1&&exactReport(stores[1].indexes[0],{name:'fitSha',keyPath:'fitSha',unique:true,multiEntry:false}),'COACH-REPORT-INDEX')
}
export function rawFitRow(sha,bytes){
 ck(validDigest(sha)&&bytes instanceof Uint8Array&&bytes.length>=14&&bytes.length<=16*1024*1024,'COACH-FIT-ROW');return {schema:FIT_ROW,sha256:sha,bytes:bytes.slice()}
}
export async function inspectFitRow(key,row,{signal}={}){
 ck(validDigest(key)&&keys(row,['schema','sha256','bytes'])&&row.schema===FIT_ROW&&row.sha256===key&&row.bytes instanceof Uint8Array&&row.bytes.length>=14&&row.bytes.length<=16*1024*1024,'COACH-FIT-ROW');
 const f=await inspectFitOriginal(row.bytes,{explicit:true,signal});ck(f.sha256===key,'COACH-FIT-EMPREINTE');return f
}
export function validateReportRowShape(key,row){
 ck(validId(key)&&keys(row,Object.hasOwn(row??{},'fitSha')?['schema','id','sourceHead','report','fitSha']:['schema','id','sourceHead','report'])&&row.schema===REPORT_ROW&&row.id===key&&validDigest(row.sourceHead)&&row.report?.id===key&&row.report?.sourceHead===row.sourceHead,'COACH-REPORT-ROW');
 if(Object.hasOwn(row,'fitSha'))ck(validDigest(row.fitSha),'COACH-FIT-LINK');return row
}
// A newly computed report can share in-memory arrays between rubrics. Make a
// lossless tree (no alias) compatible with the independent record codec.
function detachReport(x,depth=0){
 ck(depth<=128,'COACH-REPORT-DEPTH');if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x;
 if(Array.isArray(x))return x.map(v=>detachReport(v,depth+1));
 ck(x&&Object.getPrototypeOf(x)===Object.prototype,'COACH-REPORT-TYPE');return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,detachReport(v,depth+1)]))
}
export function deviceReportRow(report,fitSha=null){
 const row={schema:REPORT_ROW,id:report.id,sourceHead:report.sourceHead,report:detachReport(report),...(fitSha!==null?{fitSha}:{})};return validateReportRowShape(row.id,row)
}
function nativeView(stores){
 const activities=new Map(stores[2].rows.map(([id,header])=>[id,{header,rows:[]}]));
 for(const [key,row] of stores[1].rows)activities.get(key[0]).rows.push(row);
 return {activities,store:{list:async()=>[...activities.values()].map(x=>x.header),read:async id=>{const x=activities.get(id);ck(x,'ACTIVITY-ABSENT');return x}}}
}
export async function validateCoachReportRows(nativeStores,reportStores,{signal}={}){
 const active=()=>ck(!signal?.aborted,'INTERROMPU');active();
 ck(Array.isArray(reportStores)&&reportStores.length===2&&reportStores.every((s,i)=>s.name===REPORT_STORES[i]&&Array.isArray(s.rows)),'COACH-REPORT-STORES');
 // An empty-absent native source is represented by three empty stores.
 const native=await validateNativeActivityRows(nativeStores,{signal}),{activities,store}=nativeView(nativeStores),fits=new Map(),reports=new Map(),used=new Set();
 for(const entry of reportStores[0].rows){
  active();ck(Array.isArray(entry)&&entry.length===2&&!fits.has(entry[0]),'COACH-FIT-KEY');const [key,row]=entry,f=await inspectFitRow(key,row,{signal});fits.set(key,{f,row})
 }
 for(const entry of reportStores[1].rows){
  active();ck(Array.isArray(entry)&&entry.length===2&&!reports.has(entry[0]),'COACH-REPORT-KEY');const [id,row]=entry;validateReportRowShape(id,row);
  const a=activities.get(id);ck(a&&a.header.status==='STOPPED'&&row.sourceHead===a.header.head,'COACH-REPORT-ORPHAN-OR-HEAD');
  const hash=row.fitSha??null,fit=hash===null?null:fits.get(hash);
  ck(hash===null||fit&&!used.has(hash),'COACH-FIT-ORPHAN-OR-DUPLICATE');if(hash!==null)used.add(hash);
  const recomputed=await analyzeSavedCoachReport(store,id,{explicit:true,fitBytes:fit?.row.bytes??null,confirmFitSha:hash,signal});
  ck(exactReport(row.report,recomputed),'COACH-REPORT-RECOMPUTE-MISMATCH');reports.set(id,{id,sourceHead:row.sourceHead,fitSha:hash})
 }
 active();return {summary:{...native,reports:reports.size,pendingReports:native.stopped-reports.size,fitOriginals:fits.size,associatedFits:used.size,pendingFits:fits.size-used.size,allReportRowsVerified:true,liveRestorePerformed:false,activationAuthorized:false},nativeHeaders:[...activities.values()].map(x=>x.header),reports:[...reports.values()],fitRefs:[...fits.values()].map(({f})=>({sha256:f.sha256,kind:f.kind,startMs:f.startMs,endMs:f.endMs,associated:used.has(f.sha256)}))}
}
export const emptyNativeStores=()=>['analyses','events','sessions'].map(name=>({name,rows:[]}));
export const emptyReportStores=()=>REPORT_STORES.map(name=>({name,rows:[]}));

// R32AL report writer, field IDB and same route-store lease only.
import {assertFieldScope as assertBankScope} from './field-scope.mjs';
import {requireFieldIdb} from './field-namespace.mjs';
import {requireFieldRouteStore} from './device-context-bank.mjs';
import {evaluateRecoveryStartup} from '../../startup/recovery-gate-v1.mjs';
import {REPORT_DB,REPORT_STORES,validateCoachReportStoreSchemas,inspectFitRow,rawFitRow,validateReportRowShape,deviceReportRow,exactReport} from '../../origin-backup/coach-report-validation-v1.mjs';
import {inspectFitOriginal,reviewFitAgainstStore} from '../r32w/fit-reconciliation.mjs';
import {analyzeSavedCoachReport} from '../r32w/report.mjs';
import {validId,validDigest} from '../r32r/journal.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('REQUEST'))});
const done=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no(t.error??Error('ABORT'));t.onerror=()=>{}});
const bytesEqual=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((v,i)=>v===b[i]);
export function createCoachReportDeviceBank({nativeStore,explicit=false,idb}={}){
 assertBankScope();requireFieldIdb(idb);const {leaseHeld}=requireFieldRouteStore(nativeStore,idb);ck(explicit===true,'CONSENTEMENT-TERRAIN');
 const active=async()=>{assertBankScope();const g=await evaluateRecoveryStartup({explicit:true,idb});ck(g.dataAccessAllowed===true,'RECOVERY-SOURCE-BLOQUEE')};
 async function tx(mode,fn,create=false){
  await active();if(mode==='readwrite')leaseHeld();const r=idb.open(REPORT_DB,1);let absent=false;r.onupgradeneeded=()=>{if(!create||r.result.objectStoreNames.length){absent=true;r.transaction.abort();return}
   r.result.createObjectStore('fits');r.result.createObjectStore('reports').createIndex('fitSha','fitSha',{unique:true})};
  const db=await req(r).catch(e=>{if(absent)throw Error('DATABASE-ABSENT');throw e});
  try{ck(db.version===1&&JSON.stringify([...db.objectStoreNames])===JSON.stringify(REPORT_STORES),'COACH-REPORT-STORE');
   if(mode==='readwrite')leaseHeld();const t=mode==='readwrite'?db.transaction(REPORT_STORES,mode,{durability:'strict'}):db.transaction(REPORT_STORES,mode),finished=done(t);finished.catch(()=>{});
   try{const stores=REPORT_STORES.map(name=>{const s=t.objectStore(name);return {name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes:[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}})}});validateCoachReportStoreSchemas(stores);const v=await fn(t);await finished;return v}catch(e){try{t.abort()}catch{}await finished.catch(()=>{});throw e}
  }finally{db.close()}
 }
 async function get(store,key){try{return await tx('readonly',t=>req(t.objectStore(store).get(key)))}catch(e){if(e.message==='DATABASE-ABSENT')return undefined;throw e}}
 async function readFit(sha){ck(validDigest(sha),'FIT-IDENTITE');const row=await get('fits',sha);ck(row,'FIT-ABSENT');const fit=await inspectFitRow(sha,row);return {row,fit}}
 async function importFit(bytes,{explicit:consent=false}={}){
  await active();ck(consent===true&&bytes instanceof Uint8Array,'FIT-CONSENTEMENT');const raw=bytes.slice(),f=await inspectFitOriginal(raw,{explicit:true}),row=rawFitRow(f.sha256,raw);
  const added=await tx('readwrite',async t=>{const s=t.objectStore('fits'),prior=await req(s.get(f.sha256));if(prior){ck(prior.schema===row.schema&&prior.sha256===row.sha256&&Object.keys(prior).length===3&&bytesEqual(prior.bytes,row.bytes),'FIT-ORIGINAL-CONFLICT');return false}await req(s.add(row,f.sha256));return true},true);
  const check=await readFit(f.sha256);ck(bytesEqual(check.row.bytes,raw),'FIT-READBACK');return {sha256:f.sha256,newOriginal:added,originalStored:true,independentActivityCreated:false,status:'STORED-REVIEW-REQUIRED',activationAuthorized:false}
 }
 async function reviewFit(sha,{explicit:consent=false}={}){
  ck(consent===true,'CONSENTEMENT');const {fit}=await readFit(sha);return reviewFitAgainstStore(nativeStore,fit,{explicit:true})
 }
 async function read(id){
  ck(validId(id),'IDENTITY');const row=await get('reports',id);if(row===undefined)return null;validateReportRowShape(id,row);
  const sha=row.fitSha??null,fit=sha===null?null:await readFit(sha),rebuilt=await analyzeSavedCoachReport(nativeStore,id,{explicit:true,fitBytes:fit?.row.bytes??null,confirmFitSha:sha});
  ck(exactReport(rebuilt,row.report),'COACH-REPORT-RECOMPUTE-MISMATCH');return {report:rebuilt,fitSha:sha,verified:true,deviceBankOnly:true,activationAuthorized:false}
 }
 async function save(id,{explicit:consent=false,confirmFitSha=null}={}){
  await active();ck(consent===true&&validId(id)&&(confirmFitSha===null||validDigest(confirmFitSha)),'CONSENTEMENT');const prior=await get('reports',id);
  if(prior){const original=await read(id);if(original.fitSha!==null){ck(confirmFitSha===null||confirmFitSha===original.fitSha,'FIT-ALTERNATIVE-REVIEW');return original}if(confirmFitSha===null)return original}
  const fit=confirmFitSha===null?null:await readFit(confirmFitSha),report=await analyzeSavedCoachReport(nativeStore,id,{explicit:true,fitBytes:fit?.row.bytes??null,confirmFitSha}),row=deviceReportRow(report,confirmFitSha);
  await tx('readwrite',async t=>{
   const s=t.objectStore('reports'),current=await req(s.get(id));ck((prior===undefined&&current===undefined)||(prior!==undefined&&current!==undefined&&exactReport(prior,current)),'REPORT-CONFLICT');
   if(fit){const f=await req(t.objectStore('fits').get(confirmFitSha));ck(f?.sha256===confirmFitSha&&f.schema===fit.row.schema&&Object.keys(f).length===3&&bytesEqual(f.bytes,fit.row.bytes),'FIT-ORIGINAL-CONFLICT')}
   if(current)await req(s.put(row,id));else await req(s.add(row,id))
  },true);return read(id)
 }
 async function finish(id,options){await active();await nativeStore.finish(id,options);return save(id,{explicit:true})}
 return Object.freeze({importFit,reviewFit,read,save,finish,deviceBankOnly:true,productionWriterAuthorized:false,activationAuthorized:false})
}

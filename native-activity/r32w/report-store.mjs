// Isolated fixture-only derived report cache + original FIT link.
// Not in V4 backup inventory: never open on an operational/device origin.
import {analyzeSavedCoachReport} from './report.mjs';
import {validId} from '../r32r/journal.mjs';
import {canonicalV4} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('REQUEST'))});
const done=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no(t.error??Error('ABORT'));t.onerror=()=>{}});
const equal=(a,b)=>canonicalV4(a)===canonicalV4(b);
export function createCoachReportFixture({nativeStore,dbName,explicit=false,idb=globalThis.indexedDB}={}){
 ck(explicit===true&&typeof nativeStore?.read==='function'&&nativeStore.fixtureOnly===true&&/^ccai-native-report-r32w-test-[a-z0-9-]{1,60}$/.test(dbName??'')&&idb,'FIXTURE-ONLY');
 const identity=id=>ck(validId(id),'IDENTITY');
 async function tx(mode,fn,create=false){
  const r=idb.open(dbName,1);let absent=false;r.onupgradeneeded=()=>{if(!create||r.result.objectStoreNames.length){absent=true;r.transaction.abort();return}
   const s=r.result.createObjectStore('reports');s.createIndex('fitSha','fitSha',{unique:true})};
  const db=await req(r).catch(e=>{if(absent)throw Error('DATABASE-ABSENT');throw e});
  try{ck(db.objectStoreNames.length===1&&db.objectStoreNames[0]==='reports','STORE-SCHEMA');
   const t=mode==='readwrite'?db.transaction('reports',mode,{durability:'strict'}):db.transaction('reports',mode),finished=done(t);finished.catch(()=>{});
   try{const s=t.objectStore('reports');ck(s.keyPath===null&&!s.autoIncrement&&s.indexNames.length===1&&s.index('fitSha').unique&&s.index('fitSha').keyPath==='fitSha'&&!s.index('fitSha').multiEntry,'STORE-SCHEMA');const v=await fn(s);await finished;return v}catch(e){try{t.abort()}catch{}await finished.catch(()=>{});throw e}
  }finally{db.close()}
 }
 async function stored(id){identity(id);try{return await tx('readonly',s=>req(s.get(id)))}catch(e){if(e.message==='DATABASE-ABSENT')return undefined;throw e}}
 async function read(id){
  const row=await stored(id);if(row===undefined)return null;ck(row.id===id&&row.schema==='CCAI-report-fixture-row-v1'&&row.sourceHead===row.report?.sourceHead,'REPORT-ROW');
  const fitBytes=row.fitBytes??null,fitSha=row.fitSha??null;ck((fitSha===null&&fitBytes===null)||(fitBytes instanceof Uint8Array&&typeof fitSha==='string'),'FIT-LINK');
  const rebuilt=await analyzeSavedCoachReport(nativeStore,id,{explicit:true,fitBytes,confirmFitSha:fitSha});
  ck(equal(rebuilt,row.report),'REPORT-RECOMPUTE-MISMATCH');return {report:rebuilt,fitBytes:fitBytes?.slice()??null,fixtureOnly:true,verified:true,activationAuthorized:false}
 }
 async function save(id,{fitBytes=null,confirmFitSha=null,explicit:consent=false}={}){
  identity(id);ck(consent===true,'CONSENTEMENT');const prior=await stored(id),original=fitBytes?.slice()??null;
  if(prior?.fitSha!==undefined&&prior?.fitSha!==null){ck(confirmFitSha===null||confirmFitSha===prior.fitSha,'FIT-LINK-EXISTS');const existing=await read(id);if(original){const same=existing.fitBytes.length===original.length&&existing.fitBytes.every((v,i)=>v===original[i]);ck(same,'FIT-ALTERNATIVE-REVIEW')}return existing}
  if(prior)await read(id);
  if(original)ck(typeof confirmFitSha==='string','FIT-CONFIRMATION');else ck(confirmFitSha===null,'FIT-ABSENT');
  const report=await analyzeSavedCoachReport(nativeStore,id,{explicit:true,fitBytes:original,confirmFitSha});
  const row={schema:'CCAI-report-fixture-row-v1',id,sourceHead:report.sourceHead,report,...(original?{fitBytes:original,fitSha:confirmFitSha}:{})};
  await tx('readwrite',async s=>{const current=await req(s.get(id));ck((prior===undefined&&current===undefined)||(prior!==undefined&&current!==undefined&&current.id===prior.id&&current.sourceHead===prior.sourceHead&&!Object.hasOwn(current,'fitSha')&&equal(current.report,prior.report)),'REPORT-CONFLICT');
   if(current)await req(s.put(row,id));else await req(s.add(row,id))},true);
  return read(id)
 }
 async function finish(id,options){await nativeStore.finish(id,options);return save(id,{explicit:true})}
 // STOP survives a missing report or failed report transaction; retry is
 // explicit, idempotent and recomputes from the same authoritative original.
 return Object.freeze({save,read,finish,fixtureOnly:true,productionWriterAuthorized:false,activationAuthorized:false})
}

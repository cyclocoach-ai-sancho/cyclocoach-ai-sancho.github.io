// R32AM: reproduced DEVICE journal semantics in a physically mapped field namespace only.
import {beginJournal,appendJournal,verifyJournal,validateHeader,validId,validDigest} from '../r32r/journal.mjs';
import {analyzeNativeActivity} from '../r32r/analysis.mjs';
import {ACTIVITY_DB,ACTIVITY_STORES} from '../../origin-backup/native-activity-validation-v1.mjs';
import {assertFieldScope as assertBankScope} from './field-scope.mjs';
import {requireFieldIdb} from './field-namespace.mjs';
const names=ACTIVITY_STORES;
const ck=(b,m)=>{if(!b)throw Error(m)};
const equal=(a,b)=>a===b||!!(a&&b&&typeof a==='object'&&typeof b==='object'&&Object.getPrototypeOf(a)===Object.getPrototypeOf(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])));
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error??Error('REQUEST'))});
const completed=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error??Error('ABORT'));t.onerror=()=>{}});
export function createNativeActivityDeviceBank({explicit=false,idb,keyRange=globalThis.IDBKeyRange,writeGuard}={}){
 assertBankScope();requireFieldIdb(idb);ck(explicit===true&&keyRange&&typeof writeGuard==='function','BANQUE-TERRAIN-BAIL');const dbName=ACTIVITY_DB;
 const identity=id=>ck(validId(id),'IDENTITY');
 async function open(create=false){
  assertBankScope();
  const r=idb.open(dbName,1);let absent=false;
  r.onupgradeneeded=()=>{if(!create||r.result.objectStoreNames.length!==0){absent=true;r.transaction.abort();return}for(const n of names)r.result.createObjectStore(n)};
  const db=await req(r).catch(e=>{if(absent)throw Error('DATABASE-ABSENT');throw e});
  try{ck(equal([...db.objectStoreNames].sort(),names),'STORE-SCHEMA');const t=db.transaction(names);for(const n of names){const s=t.objectStore(n);ck(s.keyPath===null&&!s.autoIncrement&&s.indexNames.length===0,'STORE-SCHEMA')}return db}catch(e){db.close();throw e}
 }
 async function transaction(stores,mode,fn,{create=false}={}){
  if(mode==='readwrite')writeGuard();const db=await open(create);
  try{
   if(mode==='readwrite')writeGuard();const t=mode==='readwrite'?db.transaction(stores,mode,{durability:'strict'}):db.transaction(stores,mode);
   const done=completed(t);done.catch(()=>{});
   try{const result=await fn(t);await done;return result}catch(e){try{t.abort()}catch{}await done.catch(()=>{});throw e}
  }finally{db.close()}
 }
 function range(id){return keyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])}
 async function header(id){identity(id);return transaction(['sessions'],'readonly',async t=>{const h=await req(t.objectStore('sessions').get(id));ck(h&&validateHeader(h).id===id&&h.provenance==='DEVICE','ACTIVITY-ABSENT-OR-INVALID');return h})}
 async function read(id){
  identity(id);
  const x=await transaction(names,'readonly',async t=>{
   const s=t.objectStore('sessions'),e=t.objectStore('events'),a=t.objectStore('analyses');
   const [h,rows,keys,analysis]=await Promise.all([req(s.get(id)),req(e.getAll(range(id))),req(e.getAllKeys(range(id))),req(a.get(id))]);
   return {h,rows,keys,analysis}
  });
  ck(x.h&&x.h.id===id&&x.h.provenance==='DEVICE','ACTIVITY-ABSENT-OR-INVALID');
  ck(equal(x.keys,x.rows.map((_,i)=>[id,i])),'EVENT-KEYS');
  const v=await verifyJournal(x.h,x.rows);
  if(x.analysis!==undefined)ck(equal(x.analysis,await analyzeNativeActivity(v.header,v.rows)),'ANALYSIS-INVALID');
  return {...v,analysis:x.analysis??null,analysisPending:v.header.status==='STOPPED'&&x.analysis===undefined}
 }
 async function start({at,id=globalThis.crypto.randomUUID()}={}){
  identity(id);const x=await beginJournal(id,at,{provenance:'DEVICE'});
  await transaction(['sessions','events'],'readwrite',async t=>{
   await Promise.all([req(t.objectStore('sessions').add(x.header,id)),req(t.objectStore('events').add(x.row,[id,0]))])
  },{create:true});
  return read(id)
 }
 async function append(id,{expectedHead,events}={}){
  ck(validDigest(expectedHead),'EXPECTED-HEAD');const h=await header(id);ck(h.head===expectedHead,'HEAD-CONFLICT');
  const x=await appendJournal(h,events);
  await transaction(['sessions','events'],'readwrite',async t=>{
   const s=t.objectStore('sessions'),e=t.objectStore('events');
   const current=await req(s.get(id));ck(equal(current,h),'HEAD-CONFLICT');
   await Promise.all([...x.rows.map(r=>req(e.add(r,[id,r.seq]))),req(s.put(x.header,id))])
  });
  const result=await transaction(['sessions','events'],'readonly',async t=>{
   const [current,...rows]=await Promise.all([req(t.objectStore('sessions').get(id)),...x.rows.map(r=>req(t.objectStore('events').get([id,r.seq])))]);
   ck(equal(current,x.header)&&equal(rows,x.rows),'COMMIT-READBACK-REVIEW');
   return {header:current,rows,verifiedWrite:true,activationAuthorized:false}
  });
  return result
 }
 async function analyzeSaved(id){
  const saved=await read(id);ck(saved.header.status==='STOPPED','ACTIVITY-NOT-SAVED');
  if(saved.analysis)return saved;
  const analysis=await analyzeNativeActivity(saved.header,saved.rows);
  await transaction(['sessions','analyses'],'readwrite',async t=>{
   const s=t.objectStore('sessions'),a=t.objectStore('analyses');
   const [h,existing]=await Promise.all([req(s.get(id)),req(a.get(id))]);
   ck(equal(h,saved.header),'HEAD-CONFLICT');
   if(existing!==undefined){ck(equal(existing,analysis),'ANALYSIS-INVALID');return}
   await req(a.add(analysis,id))
  });
  return read(id)
 }
 async function finish(id,{at,expectedHead}={}){
  // The committed STOP is retained even if the second transaction fails.
  await append(id,{expectedHead,events:[{kind:'STOP',at}]});
  return analyzeSaved(id)
 }
 async function recover(id,{at,expectedHead}={}){
  // No automatic resumption, no artificial GPS sample and no gap interpolation.
  return append(id,{expectedHead,events:[{kind:'INTERRUPT',at}]})
 }
 async function list(){
  const rows=await transaction(['sessions'],'readonly',async t=>{
   const s=t.objectStore('sessions');
   const [headers,keys]=await Promise.all([req(s.getAll()),req(s.getAllKeys())]);
   ck(headers.every((h,i)=>validateHeader(h).id===keys[i]&&h.provenance==='DEVICE'),'HEADER-KEY');
   return headers
  });
  // This is a list of headers, not an integrity report; use read(id) before recovery.
  return rows
 }
 return Object.freeze({start,append,read,recover,finish,analyzeSaved,list,deviceBankOnly:true,activationAuthorized:false})
}

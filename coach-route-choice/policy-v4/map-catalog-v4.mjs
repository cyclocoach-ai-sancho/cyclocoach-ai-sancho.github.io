// V4 isolated durable map catalog, preserving the legacy V3 database untouched.
// Source/hash agreement is not source authenticity or navigation validation.
import {verifyPackV4 as verifyPack,DEFAULT_MAX_PACK_BYTES} from './pack-v4.mjs';
import {validBox} from '../legacy/package.mjs';
import {hashObject} from '../../coach-route-forecast/long-distance/original-v1.mjs';
const DB='cyclocoach-map-catalog-v4-v1',NAMES=['revisions','metadata','payloads'],PAGE=64;
const ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,sourceAuthenticityProven:false,networkCompletenessProven:false});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
const desc=m=>[m.dataset,m.snapshot,m.source,m.profile];
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('CATALOGUE-LECTURE'))});
const sha=async raw=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))].map(x=>x.toString(16).padStart(2,'0')).join('');
export const revisionKeyV4=async m=>hashObject(['CCAI-map-catalog-revision-v4-v1',...desc(m)]);
function open(name,create){return new Promise((ok,no)=>{const r=indexedDB.open(name,1);let absent=false,failed=false;
 r.onupgradeneeded=()=>{if(!create){absent=true;r.transaction.abort();return}for(const n of NAMES)r.result.createObjectStore(n)};
 r.onblocked=()=>{failed=true;no(Error('CATALOGUE-OCCUPE'))};r.onerror=()=>absent?ok(null):no(r.error??Error('CATALOGUE-BASE'));
 r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>d.close();if(failed)d.close();else if(d.objectStoreNames.length!==NAMES.length||NAMES.some(n=>!d.objectStoreNames.contains(n))){d.close();no(Error('CATALOGUE-SCHEMA'))}else ok(d)}
})}
async function tx(name,stores,mode,fn,{create=false}={}){
 const db=await open(name,create);if(!db)return null;
 try{const t=db.transaction(stores,mode),done=new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error??Error('CATALOGUE-TRANSACTION'))});done.catch(()=>{});
  let result;try{result=await fn(t)}catch(e){try{t.abort()}catch{}await done.catch(()=>{});throw e}await done;return result
 }finally{db.close()}
}
const os=(t,n)=>t.objectStore(n);
function stateCheck(r,key){ck(r?.schema==='CCAI-map-catalog-revision-v4-v1'&&r.key===key&&Array.isArray(r.descriptor)&&r.descriptor.length===4&&r.descriptor.every(x=>typeof x==='string'&&x.length>0)&&Number.isSafeInteger(r.generation)&&r.generation>0&&r.packCount===r.generation&&Number.isSafeInteger(r.encodedBytes)&&r.encodedBytes>0,'CATALOGUE-REVISION');return r}
function metaCheck(m,key,id){ck(m?.schema==='CCAI-map-catalog-pack-v4-v1'&&m.revision===key&&m.pack?.id===id&&hex(m.pack.sha256)&&hex(m.rawSha256)&&validBox(m.pack.bbox)&&Number.isSafeInteger(m.pack.bytes)&&m.pack.bytes>0&&m.pack.bytes<=DEFAULT_MAX_PACK_BYTES,'CATALOGUE-METADONNEES');return m}
export function mapCatalogV4({dbName=DB}={}){
 ck(typeof dbName==='string'&&/^cyclocoach-map-catalog-v4-v1(?:-fixture-[a-zA-Z0-9_-]{1,60})?$/.test(dbName),'CATALOGUE-BASE');
 async function state(key){ck(hex(key),'CATALOGUE-IDENTITE');const r=await tx(dbName,['revisions'],'readonly',t=>req(os(t,'revisions').get(key)));if(!r)return null;stateCheck(r,key);ck(await hashObject(['CCAI-map-catalog-revision-v4-v1',...r.descriptor])===key,'CATALOGUE-IDENTITE');return r}
 async function readPack(key,id){
  ck(hex(key)&&typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(id),'CATALOGUE-IDENTITE');
  const r=await tx(dbName,['metadata','payloads'],'readonly',async t=>({meta:await req(os(t,'metadata').get([key,id])),raw:await req(os(t,'payloads').get([key,id]))}));
  if(!r||r.meta===undefined&&r.raw===undefined)return null;const m=metaCheck(r.meta,key,id);ck(typeof r.raw==='string'&&r.raw.length<=DEFAULT_MAX_PACK_BYTES,'CATALOGUE-PAQUET');
  const v=await verifyPack(r.raw);ck(same(v.meta,m.pack)&&await sha(r.raw)===m.rawSha256&&await revisionKeyV4(v.meta)===key,'CATALOGUE-EMPREINTE');return {meta:m,raw:r.raw,...guard()}
 }
 async function install(raw,{expectedSha,explicit=false}={}){
  ck(explicit===true&&hex(expectedSha),'CATALOGUE-CONSENTEMENT');const {meta}=await verifyPack(raw);ck(meta.sha256===expectedSha,'CATALOGUE-EMPREINTE');
  const key=await revisionKeyV4(meta),id=meta.id,rawSha256=await sha(raw),row={schema:'CCAI-map-catalog-pack-v4-v1',revision:key,pack:meta,rawSha256};
  const old=await readPack(key,id);if(old){const existingState=await state(key);ck(existingState&&same(old.meta,row)&&same(existingState.descriptor,desc(meta)),'CATALOGUE-CONFLIT');return {revision:key,id,alreadyPresent:true,state:existingState,...guard()}}
  const added=await tx(dbName,NAMES,'readwrite',async t=>{
   const ms=os(t,'metadata'),ps=os(t,'payloads'),rs=os(t,'revisions'),existing=await req(ms.get([key,id])),payload=await req(ps.get([key,id])),st=await req(rs.get(key));
   if(st){stateCheck(st,key);ck(same(st.descriptor,desc(meta)),'CATALOGUE-CONFLIT')}
   if(existing!==undefined||payload!==undefined){ck(st&&same(existing,row)&&payload===raw,'CATALOGUE-CONFLIT');return false}
   const generation=(st?.generation??0)+1,encodedBytes=(st?.encodedBytes??0)+meta.bytes;ck(Number.isSafeInteger(generation)&&Number.isSafeInteger(encodedBytes),'CATALOGUE-CAPACITE');
   await req(ms.add(row,[key,id]));await req(ps.add(raw,[key,id]));await req(rs.put({schema:'CCAI-map-catalog-revision-v4-v1',key,descriptor:desc(meta),generation,packCount:generation,encodedBytes},key));return true
  },{create:true});
  const after=await readPack(key,id);ck(after&&same(after.meta,row),'CATALOGUE-RELECTURE');return {revision:key,id,alreadyPresent:!added,state:await state(key),...guard()}
 }
 async function page(key,after=''){
  return (await tx(dbName,['metadata'],'readonly',t=>new Promise((ok,no)=>{const out=[],range=IDBKeyRange.bound([key,after],[key,'\uffff'],true,false),r=os(t,'metadata').openCursor(range);
   r.onerror=()=>no(r.error??Error('CATALOGUE-LECTURE'));r.onsuccess=()=>{try{const c=r.result;if(!c){ok(out);return}const id=c.primaryKey[1];out.push(metaCheck(c.value,key,id));if(out.length>=PAGE)ok(out);else c.continue()}catch(e){no(e)}}
  })))??[]
 }
 // Pin one version & generation for all windows in a preparation. Never select a "latest" map silently.
 async function provider(key){
  const before=await state(key);const assertPinned=async()=>ck(same(await state(key),before),'CATALOGUE-REVISION-MODIFIEE');
  async function* forWindow(w){
   ck(validBox(w?.bbox),'CATALOGUE-ZONE');await assertPinned();if(!before)return;
   let after='',seen=0,bytes=0;
   while(true){const rows=await page(key,after);await assertPinned();if(!rows.length)break;
    for(const row of rows){after=row.pack.id;seen++;bytes+=row.pack.bytes;ck(same(desc(row.pack),before.descriptor),'CATALOGUE-REVISION');
     if(!intersects(w.bbox,row.pack.bbox))continue;const r=await readPack(key,after);ck(r&&same(r.meta,row),'CATALOGUE-PAQUET');await assertPinned();yield r.raw}
    if(rows.length<PAGE)break;
   }
   ck(seen===before.packCount&&bytes===before.encodedBytes,'CATALOGUE-INVENTAIRE');await assertPinned()
  }
  return {state:before,forWindow,...guard()}
 }
 return {state,install,readPack,provider}
}

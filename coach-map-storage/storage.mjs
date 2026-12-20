import {inspect,KNOWN_ARCHIVE} from '../coach-map-review/view.mjs';
import {inspectBundle} from '../coach-map-review/legacy/banc-r19g-import-catalogue/bundle.mjs';
import {verifyPack,buildCandidateGraph} from '../coach-route-choice/legacy/package.mjs';
export const DB='cyclocoach-r27m-map-pilot-v1';
const MAX=32*1024*1024,ck=(b,m)=>{if(!b)throw Error(m)};
const sha=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
async function open(name,create){
 return new Promise((ok,no)=>{
  const r=indexedDB.open(name,1);let absent=false,failed=false;
  r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('map');else{absent=true;r.transaction.abort()}};
  r.onblocked=()=>{failed=true;no(Error('OCCUPE'))};r.onerror=()=>absent?ok(null):no(Error('DB'));
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();if(failed)db.close();else if(db.objectStoreNames.length!==1||db.objectStoreNames[0]!=='map'){db.close();no(Error('DB'))}else ok(db)};
 })
}
const readRecord=db=>new Promise((ok,no)=>{const t=db.transaction('map','readonly'),s=t.objectStore('map'),r=s.get('candidate'),c=s.count();t.oncomplete=()=>c.result!==(r.result?1:0)?no(Error('DB')):ok(r.result??null);t.onabort=t.onerror=()=>no(Error('DB'))});
function factory(name,expected,clock=()=>Date.now()){
 const candidates=new WeakMap();
 async function verify(blob,progress=()=>{}){
  ck(blob instanceof Blob&&blob.size>0&&blob.size<=MAX,'FICHIER');const raw=await blob.arrayBuffer();ck(await sha(raw)===expected,'EMPREINTE');
  const view=await inspect(raw,clock(),{onProgress:progress});ck(view.sourceIntegrityVerified===true&&view.routingAuthorized===false,'LOT');
  if(name===DB)ck(view.knownArchive===true,'PROVENANCE');
  return view;
 }
 async function checkRecord(r,progress){
  ck(r?.schema==='R27M-map-original-v1'&&Object.keys(r).length===4&&r.digest===expected&&r.blob instanceof Blob&&r.blob.size===r.size,'COPIE');
  return verify(r.blob,progress);
 }
 async function read(progress=()=>{}){
  const db=await open(name,false);if(!db)return {status:'ABSENT'};
  try{const r=await readRecord(db);if(!r)return {status:'ABSENT'};return {status:'VERIFIED',view:await checkRecord(r,progress)}}finally{db.close()}
 }
 // Read-only graph projection; never expose or alter the saved blob.
 async function readGraph(progress=()=>{}){
  const db=await open(name,false);if(!db)return {status:'ABSENT'};
  try{const r=await readRecord(db);if(!r)return {status:'ABSENT'};
   const view=await checkRecord(r,progress),v=await inspectBundle(await r.blob.arrayBuffer(),{onProgress:progress}),bodies=[];
   for(const row of v.records)bodies.push((await verifyPack(row.raw)).body);
   const graph=buildCandidateGraph(bodies);ck(graph.edges.length===view.directedEdges&&graph.routingAuthorized===false,'GRAPHE');
   return {status:'VERIFIED',view,graph};
  }finally{db.close()}
 }
 async function prepare(blob,progress){const view=await verify(blob,progress),cap=Object.freeze({view});candidates.set(cap,blob);return cap;}
 async function save(cap,{explicit=false,progress=()=>{}}={}){
  const blob=candidates.get(cap);ck(explicit===true&&blob,'CONSENTEMENT');await verify(blob,progress);
  // A verified existing copy needs no write. A damaged or incompatible one is never overwritten.
  const pre=await read(progress);if(pre.status==='VERIFIED')return {...pre,alreadyPresent:true};
  const db=await open(name,true);let committed=false,alreadyPresent=false;
  try{
   await new Promise((ok,no)=>{
    const t=db.transaction('map','readwrite'),s=t.objectStore('map'),r=s.get('candidate'),c=s.count();let n=0;t.oncomplete=()=>{committed=true;ok()};t.onabort=t.onerror=()=>no(Error('TRANSACTION'));
    function ready(){if(++n!==2)return;try{ck(c.result===(r.result?1:0),'DB');if(r.result){ck(r.result.schema==='R27M-map-original-v1'&&r.result.digest===expected&&r.result.size===blob.size,'OCCUPE');alreadyPresent=true;return}
     s.add({schema:'R27M-map-original-v1',blob,digest:expected,size:blob.size},'candidate');
    }catch{t.abort()}}
    r.onsuccess=c.onsuccess=ready;
   });
  }finally{db.close()}
  try{const after=await read(progress);ck(after.status==='VERIFIED','LECTURE');return {...after,alreadyPresent}}catch(e){if(committed)throw Error('COMMITTED-REVIEW');throw e}
 }
 return Object.freeze({prepare,read,save,readGraph});
}
export const mapStore=factory(DB,KNOWN_ARCHIVE);
// Test namespace strictly distinct from the production store; not used by the UI.
export function testStore(name,expected,clock){ck(/^cyclocoach-r27m-test-[a-z0-9-]+$/.test(name)&&/^[a-f0-9]{64}$/.test(expected),'TEST');return factory(name,expected,clock)}

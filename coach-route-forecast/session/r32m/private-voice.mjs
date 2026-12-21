// R22Q is an existing, inventoried, private local store. Read only; no network,
// no new database, no export, no replacement of the confirmed Antoine library.
import {fingerprint,unpack} from '../../../supplement/container.mjs';
import {inspectPack} from '../../../supplement/voice/core.mjs';
export const APPROVED_HASH='498ad7da3189cb8243b2e20dd6358cb8f12a30a1db50864031b9839bae28a693';
const DB='cyclocoach-r22q-supplement-isolated-v1',ck=(b,m)=>{if(!b)throw Error(m)};
function openRead(idb){return new Promise((ok,no)=>{const q=idb.open(DB,1);let failed=false;const fail=m=>{failed=true;no(Error(m))};q.onupgradeneeded=()=>{q.transaction.abort();fail('ABSENT')};q.onerror=()=>fail('BASE');q.onblocked=()=>fail('BASE');q.onsuccess=()=>{const db=q.result;if(failed){db.close();return}if(db.version!==1||[...db.objectStoreNames].join(',')!=='supplement'){db.close();fail('SCHEMA');return}db.onversionchange=()=>db.close();ok(db)}})}
export async function readCandidate({explicit=false,idb=globalThis.indexedDB}={}){
 ck(explicit===true,'CONSENTEMENT');const db=await openRead(idb);try{return await new Promise((ok,no)=>{const t=db.transaction('supplement','readonly'),s=t.objectStore('supplement'),q=s.get('candidate'),c=s.count();t.onabort=()=>no(Error('BASE'));t.onerror=()=>no(Error('BASE'));t.oncomplete=()=>{if(c.result===0&&!q.result)no(Error('ABSENT'));else if(c.result!==1||!q.result)no(Error('SCHEMA'));else ok(q.result)}})}finally{db.close()}
}
// Generic internal verifier also exercises synthetic fixtures in unit tests. The
// production entry points always use the one immutable approved pack hash.
export async function verifyPackAgainstHash(blob,hash,{active=()=>true}={}){
 ck(blob instanceof Blob&&blob.size>0&&blob.size<=65_000_000&&/^[a-f0-9]{64}$/.test(hash)&&active(),'FORMAT');
 const l=await inspectPack(await blob.arrayBuffer());ck(active()&&l.hash===hash&&l.count===152&&l.profile==='fr-CA-AntoineNeural','VOIX');
 const clip=l.clips.get('hydratation');ck(clip instanceof Blob&&clip.type==='audio/wav'&&clip.size>44,'CLIP');return clip;
}
export async function verifyCandidate(record,hash,{active=()=>true}={}){
 ck(record?.schema==='R22Q-stage-v1'&&record.blob instanceof Blob&&active(),'R22Q');
 ck(await fingerprint(record.blob,active)===record.digest,'INTEGRITE');
 const pack=await unpack(record.blob,{active});const voice=pack.entries.filter(e=>e.kind==='voice');ck(voice.length===1&&voice[0].key==='antoine','VOIX');
 return verifyPackAgainstHash(voice[0].blob,hash,{active});
}
export async function loadApprovedVoice({explicit=false,idb=globalThis.indexedDB,active=()=>true}={}){
 ck(explicit===true,'CONSENTEMENT');try{const record=await readCandidate({explicit,idb});const clip=await verifyCandidate(record,APPROVED_HASH,{active});return {status:'VERIFIED',source:'R22Q',clip}}catch(e){return {status:e?.message==='ABSENT'?'ABSENT':'REVIEW',source:null,clip:null}}
}
export async function loadApprovedFile(file,{explicit=false,active=()=>true}={}){
 ck(explicit===true,'CONSENTEMENT');try{return {status:'VERIFIED',source:'FICHIER',clip:await verifyPackAgainstHash(file,APPROVED_HASH,{active})}}catch{return {status:'REVIEW',source:null,clip:null}}
}

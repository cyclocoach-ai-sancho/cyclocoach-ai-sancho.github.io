// Transport R28T: bounded independent R22Q encrypted envelopes, authenticated order
// and a mandatory authenticated closing volume. No fixed total file/volume count.
// Sinks must keep partial outputs STAGED until the function returns successfully.
import {fingerprint} from '../../supplement/container.mjs';
import {sealReadback,confirmSecret} from './verified-seal-v1.mjs';
const schema='CCAI-backup-volume-v1',enc=new TextEncoder(),MAGIC=enc.encode('CCAIVOL1'),HEADER=12,MAX_HEADER=16384;
export const DEFAULT_VOLUME_BYTES=8*1024**2,MAX_VOLUME_BYTES=32*1024**2;
const MIN_VOLUME_BYTES=64*1024,ck=(v,m)=>{if(!v)throw Error(m)},hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[a-f0-9]+$/.test(x);
const active=signal=>!signal?.aborted;
const rand=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
const validSize=x=>Number.isSafeInteger(x)&&x>=MIN_VOLUME_BYTES&&x<=MAX_VOLUME_BYTES;
function shape(h){
 ck(h?.schema===schema&&hex(h.set,32)&&['data','finish'].includes(h.kind)&&validSize(h.volumeBytes)&&Number.isSafeInteger(h.totalBytes)&&h.totalBytes>0&&Number.isSafeInteger(h.count)&&h.count===Math.ceil(h.totalBytes/h.volumeBytes)&&Number.isSafeInteger(h.index)&&h.index>=0&&h.index<=h.count&&(h.index===0?h.previous===null:hex(h.previous,64)),'VOLUME-ENTETE');
 ck(h.kind==='data'?h.index<h.count&&h.meta===null:h.index===h.count&&h.meta!==null&&typeof h.meta==='object'&&!Array.isArray(h.meta),'VOLUME-ORDRE');
 return h;
}
function frame(h,piece){const raw=enc.encode(JSON.stringify(shape(h)));ck(raw.length>0&&raw.length<=MAX_HEADER,'VOLUME-ENTETE');const b=new Uint8Array(HEADER);b.set(MAGIC);new DataView(b.buffer).setUint32(8,raw.length,true);return new Blob([b,raw,piece])}
// Each yield is one complete encrypted file. The consumer may save and release it
// before requesting the next volume. No final record is yielded after cancellation.
export async function* createVerifiedBackupVolumes(blob,password,confirmation,{explicit=false,volumeBytes=DEFAULT_VOLUME_BYTES,signal,beforeFinish,confirmFinish=()=>{},progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');confirmSecret(password,confirmation);ck(blob instanceof Blob&&Number.isSafeInteger(blob.size)&&blob.size>0&&validSize(volumeBytes)&&typeof beforeFinish==='function'&&typeof confirmFinish==='function','VOLUME-PARAMETRES');
 const base={schema,set:rand(),volumeBytes,totalBytes:blob.size,count:Math.ceil(blob.size/volumeBytes)};let previous=null;
 for(let index=0;index<base.count;index++){
  ck(active(signal),'INTERROMPU');const offset=index*volumeBytes,piece=blob.slice(offset,offset+volumeBytes),h={...base,kind:'data',index,previous,meta:null};
  const {file,proof}=await sealReadback(frame(h,piece),password,{active:()=>active(signal),progress});previous=await fingerprint(file,()=>active(signal));ck(active(signal),'INTERROMPU');progress(offset+piece.size,blob.size,'ensemble');
  yield {file,name:'CycloCoach-vol-'+base.set+'-'+String(index+1).padStart(6,'0')+'.ccav',index,final:false,proof};
 }
 ck(active(signal),'INTERROMPU');const meta=await beforeFinish();ck(active(signal),'INTERROMPU');
 const {file,proof}=await sealReadback(frame({...base,kind:'finish',index:base.count,previous,meta},new Blob()),password,{active:()=>active(signal),progress});
 await confirmFinish();ck(active(signal),'INTERROMPU');yield {file,name:'CycloCoach-vol-'+base.set+'-FIN.ccav',index:base.count,final:true,proof:{...proof,allGeneratedVolumesReadbackVerified:true}};
}

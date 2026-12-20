// Transport R28T: bounded independent R22Q encrypted envelopes, authenticated order
// and a mandatory authenticated closing volume. No fixed total file/volume count.
// Sinks must keep partial outputs STAGED until the function returns successfully.
import {seal,unseal,fingerprint} from '../../supplement/container.mjs';
const schema='CCAI-backup-volume-v1',enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),MAGIC=enc.encode('CCAIVOL1'),HEADER=12,MAX_HEADER=16384;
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
async function decode(blob){
 ck(blob.size>=HEADER&&blob.size<=MAX_VOLUME_BYTES+HEADER+MAX_HEADER,'VOLUME-TAILLE');const b=new Uint8Array(await blob.slice(0,HEADER).arrayBuffer());ck(MAGIC.every((x,i)=>b[i]===x),'VOLUME-FORMAT');const n=new DataView(b.buffer).getUint32(8,true);ck(n>0&&n<=MAX_HEADER&&HEADER+n<=blob.size,'VOLUME-ENTETE');
 const h=shape(JSON.parse(dec.decode(await blob.slice(HEADER,HEADER+n).arrayBuffer()))),piece=blob.slice(HEADER+n);
 ck(piece.size===(h.kind==='data'?Math.min(h.volumeBytes,h.totalBytes-h.index*h.volumeBytes):0),'VOLUME-TAILLE');return {h,piece}
}
const common=(a,b)=>a.set===b.set&&a.totalBytes===b.totalBytes&&a.count===b.count&&a.volumeBytes===b.volumeBytes;
// Each yield is one complete encrypted file. The consumer may save and release it
// before requesting the next volume. No final record is yielded after cancellation.
export async function* createBackupVolumes(blob,password,{explicit=false,volumeBytes=DEFAULT_VOLUME_BYTES,signal,beforeFinish,confirmFinish=()=>{},progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');ck(blob instanceof Blob&&Number.isSafeInteger(blob.size)&&blob.size>0&&validSize(volumeBytes)&&typeof beforeFinish==='function'&&typeof confirmFinish==='function','VOLUME-PARAMETRES');
 const base={schema,set:rand(),volumeBytes,totalBytes:blob.size,count:Math.ceil(blob.size/volumeBytes)};let previous=null;
 for(let index=0;index<base.count;index++){
  ck(active(signal),'INTERROMPU');const offset=index*volumeBytes,piece=blob.slice(offset,offset+volumeBytes),h={...base,kind:'data',index,previous,meta:null};
  const file=await seal(frame(h,piece),password,{active:()=>active(signal)});previous=await fingerprint(file,()=>active(signal));ck(active(signal),'INTERROMPU');progress(offset+piece.size,blob.size);
  yield {file,name:'CycloCoach-vol-'+base.set+'-'+String(index+1).padStart(6,'0')+'.ccav',index,final:false};
 }
 ck(active(signal),'INTERROMPU');const meta=await beforeFinish();ck(active(signal),'INTERROMPU');
 const file=await seal(frame({...base,kind:'finish',index:base.count,previous,meta},new Blob()),password,{active:()=>active(signal)});
 await confirmFinish();ck(active(signal),'INTERROMPU');yield {file,name:'CycloCoach-vol-'+base.set+'-FIN.ccav',index:base.count,final:true};
}
// Files must be supplied in exact order. No trusting filenames, no auto-sort. The
// onPart sink may spool to temporary storage; caller commits only after return.
export async function readBackupVolumes(files,password,{explicit=false,signal,onPart,progress=()=>{}}={}){
 ck(explicit===true&&active(signal)&&typeof onPart==='function','CONSENTEMENT');
 let base=null,previous=null,index=0,total=0,ended=false,meta=null;
 for await(const file of files){
  ck(active(signal)&&!ended,'VOLUME-SUPPLEMENTAIRE-OU-INTERROMPU');
  // Reject huge individual input before invoking the older container decoder.
  ck(file instanceof Blob&&file.size<=MAX_VOLUME_BYTES+HEADER+MAX_HEADER+2048,'VOLUME-TAILLE');
  const {h,piece}=await decode(await unseal(file,password,{active:()=>active(signal)}));
  if(!base)base=h;
  ck(common(base,h)&&h.index===index&&h.previous===previous,'VOLUME-CHAINE');
  if(h.kind==='finish'){ck(index===base.count&&total===base.totalBytes,'VOLUME-INCOMPLET');meta=h.meta;ended=true;continue}
  ck(total===h.index*h.volumeBytes,'VOLUME-ORDRE');previous=await fingerprint(file,()=>active(signal));ck(active(signal),'INTERROMPU');
  await onPart(piece,{index,totalBytes:base.totalBytes});total+=piece.size;index++;progress(total,base.totalBytes)
 }
 ck(active(signal)&&ended&&base&&index===base.count&&total===base.totalBytes,'VOLUME-INCOMPLET');return {meta,totalBytes:total,volumeCount:index,complete:true};
}

// R28V: authenticate each selected file independently to recover its index. File
// names, picker order, timestamps and extensions are not evidence. Keep only
// encrypted file references and small headers, not decrypted data fragments.
// readBackupVolumes must still independently revalidate the ordered stream.
export async function orderBackupVolumes(files,password,{explicit=false,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const indexed=new Map();let base=null;
 for await(const file of files){
  ck(active(signal),'INTERROMPU');ck(file instanceof Blob&&file.size<=MAX_VOLUME_BYTES+HEADER+MAX_HEADER+2048,'VOLUME-TAILLE');
  const {h}=await decode(await unseal(file,password,{active:()=>active(signal)}));
  if(!base)base=h;
  ck(common(base,h)&&!indexed.has(h.index),'VOLUME-ENSEMBLE-OU-DOUBLON');
  const digest=h.kind==='data'?await fingerprint(file,()=>active(signal)):null;
  ck(active(signal),'INTERROMPU');
  indexed.set(h.index,{file,index:h.index,previous:h.previous,digest});progress(indexed.size,base.count+1)
 }
 ck(active(signal)&&base&&indexed.size===base.count+1,'VOLUME-INCOMPLET');
 const ordered=[];let previous=null;
 for(let i=0;i<=base.count;i++){
  const r=indexed.get(i);ck(r&&r.previous===previous&&(i===base.count?r.digest===null:hex(r.digest,64)),'VOLUME-CHAINE');ordered.push(r.file);previous=r.digest
 }
 return {files:ordered,totalBytes:base.totalBytes,volumeCount:base.count,authenticatedOrder:true};
}

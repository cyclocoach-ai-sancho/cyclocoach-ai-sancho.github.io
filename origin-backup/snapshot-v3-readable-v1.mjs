// R31G2: same canonical V3 validation, with explicit chunk decoder and row-stage diagnostics.
import {validateManifest,SNAPSHOT_SCHEMA} from './snapshot-v3.mjs';
import {EXTENDED} from './inventory-v3.mjs';
import {validateV4DatabaseRows} from './v4-backup-validation.mjs';
import {encodeRecord} from './record-v3.mjs';
import {decodeRecord} from './record-v3-readable-v1.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
export {SNAPSHOT_SCHEMA};
const MAGIC=new TextEncoder().encode('CCAISNP3'),ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted,safeSize=n=>Number.isSafeInteger(n)&&n>=0;
export function tagged(e,phase,row){
 const msg=String(e?.message??''),safe=/^[A-Z0-9-]{1,90}$/.test(msg)?msg:(e?.name==='TypeError'?'TYPE-ERROR':e?.name==='NotReadableError'?'NOT-READABLE':e?.name==='QuotaExceededError'?'QUOTA':e?.name==='DataCloneError'?'DATA-CLONE':'ERREUR');
 return Error(phase+'-LIGNE-'+row+'-'+safe,{cause:e});
}
export async function parseSnapshot(blob,{signal,onManifest=()=>{},onRecord=()=>{},idb=globalThis.indexedDB,binaryMode='copy'}={}){
 ck(blob instanceof Blob&&blob.size>16,'ARCHIVE-TAILLE');const h=new Uint8Array(await blob.slice(0,8).arrayBuffer());ck(MAGIC.every((v,i)=>h[i]===v),'ARCHIVE-FORMAT');let offset=8,ordinal=0;
 async function frame(){ck(active(signal)&&offset+8<=blob.size,'INTERROMPU-OU-TRONQUE');const n=Number(new DataView(await blob.slice(offset,offset+8).arrayBuffer()).getBigUint64(0,true));offset+=8;ck(safeSize(n)&&n>0&&n<=blob.size-offset,'ARCHIVE-TRONQUE');const b=blob.slice(offset,offset+n);offset+=n;return b}
 const mf=await frame(),manifest=validateManifest(await decodeRecord(mf,{signal,binaryMode}));await assertExactBlob(mf,encodeRecord(manifest),{active:()=>active(signal)});await onManifest(manifest,mf);
 for(const d of manifest.databases){const extended=EXTENDED.some(x=>x.name===d.name)&&d.version!==null,v4=[];for(const s of d.stores){let prev,hasPrev=false;const rows=[];
  for(let i=0;i<s.count;i++){let raw,row;try{raw=await frame();row=await decodeRecord(raw,{signal,binaryMode})}catch(e){throw tagged(e,'LECTURE',ordinal+1)};ck(Array.isArray(row)&&row.length===2&&0 in row&&1 in row,'ARCHIVE-LIGNE');
   try{ck(idb.cmp(row[0],row[0])===0&&(!hasPrev||idb.cmp(prev,row[0])<0),'ARCHIVE-CLE')}catch{throw Error('ARCHIVE-CLE')}
   prev=row[0];hasPrev=true;try{await assertExactBlob(raw,encodeRecord(row),{active:()=>active(signal)})}catch(e){throw tagged(e,'COMPARAISON',ordinal+1)};
   if(extended)rows.push(row);try{await onRecord({ordinal,database:d.name,store:s.name,key:row[0],value:row[1]},raw)}catch(e){throw tagged(e,'ENREGISTREMENT',ordinal+1)}ordinal++;
  }
  if(extended)v4.push({name:s.name,rows});
 }if(extended)await validateV4DatabaseRows(d.name,v4)}
 ck(active(signal)&&offset===blob.size&&ordinal===manifest.rowCount,'ARCHIVE-INCOMPLETE-OU-SUPPLEMENTAIRE');return manifest;
}

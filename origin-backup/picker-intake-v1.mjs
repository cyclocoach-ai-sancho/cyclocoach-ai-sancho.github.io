// R31G: isolate encrypted picker files from transient Android document-provider references.
// Exactly one arrayBuffer() read of each selected File; no secret, decrypted bytes, or names stored.
import {sha} from '../supplement/container.mjs';
import {MAX_VOLUME_BYTES} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
const HEADER=40,CHUNK=4*1024**2,MAX=MAX_VOLUME_BYTES+12+16384+2048;
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>!s?.aborted;
const magic=new TextEncoder().encode('CCAI22Q1');
export function checkEncryptedEnvelope(bytes){
 const b=new Uint8Array(bytes);ck(b.byteLength>HEADER+16&&b.byteLength<=MAX&&magic.every((x,i)=>b[i]===x),'FICHIER-ENVELOPPE');
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength),n=v.getUint32(32,true);
 ck(n>0&&v.getUint32(36,true)===CHUNK&&b.byteLength===HEADER+n+Math.ceil(n/CHUNK)*16,'FICHIER-ENVELOPPE');
}
async function absent(dir,name,folder=false){
 try{await (folder?dir.getDirectoryHandle(name):dir.getFileHandle(name));throw Error('RECEPTION-RESIDUELLE')}catch(e){if(e.name!=='NotFoundError')throw e}
}
export async function createEncryptedIntake({explicit=false,storage=globalThis.navigator?.storage}={}){
 ck(explicit===true&&typeof storage?.getDirectory==='function','ESPACE-PRIVE-INDISPONIBLE');
 const root=await storage.getDirectory(),parent=await root.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1',{create:true});
 const session='intake-'+crypto.randomUUID();await absent(parent,session,true);const dir=await parent.getDirectoryHandle(session,{create:true});
 const entries=new Map();let busy=false,closed=false,dirty=false;
 const summary=()=>({count:entries.size,bytes:[...entries.values()].reduce((s,e)=>s+e.size,0),cleanupRequired:dirty});
 function start(){ck(!busy&&!closed&&!dirty,'RECEPTION-OCCUPEE-OU-NETTOYAGE');busy=true}
 async function add(file,{signal}={}){
  start();let name=null,writer=null,committed=false,keep=false;
  try{
   ck(active(signal),'INTERROMPU');ck(file instanceof Blob&&file.size>HEADER+16&&file.size<=MAX,'FICHIER-TAILLE');
   // Initiate the external read immediately, before any OPFS awaits or secret entry.
   let bytes;try{bytes=await file.arrayBuffer()}catch(e){throw Error('FICHIER-SELECTION-ILLISIBLE',{cause:e})}
   ck(active(signal),'INTERROMPU');ck(bytes.byteLength===file.size,'FICHIER-TAILLE-MODIFIEE');checkEncryptedEnvelope(bytes);
   const digest=await sha(bytes);if(entries.has(digest))return {...summary(),duplicate:true};
   name='encrypted-'+crypto.randomUUID()+'.ccav';await absent(dir,name);
   const handle=await dir.getFileHandle(name,{create:true});writer=await handle.createWritable({keepExistingData:false});
   await writer.write(bytes);await writer.close();committed=true;bytes=null;
   const f=await handle.getFile();ck(f.size===file.size&&await sha(await f.arrayBuffer())===digest,'RECEPTION-RELECTURE');
   ck(active(signal),'INTERROMPU');entries.set(digest,{name,size:f.size,digest,handle});keep=true;
   return {...summary(),duplicate:false};
  }finally{
   let cleanupError=false;
   if(writer&&!committed)try{await writer.abort()}catch{}
   if(name&&!keep)try{await dir.removeEntry(name);await absent(dir,name)}catch(e){if(e.name!=='NotFoundError')cleanupError=true}
   busy=false;if(cleanupError){dirty=true;throw Error('RECEPTION-NETTOYAGE')}
  }
 }
 async function files({signal}={}){
  start();try{ck(entries.size>0,'FICHIERS-ABSENTS');const out=[];
   for(const e of entries.values()){ck(active(signal),'INTERROMPU');const b=await e.handle.getFile();ck(b.size===e.size&&await sha(await b.arrayBuffer())===e.digest,'RECEPTION-RELECTURE');out.push(b)}
   return out;
  }finally{busy=false}
 }
 async function close(){
  ck(!busy&&!closed,'RECEPTION-OCCUPEE');busy=true;
  try{
   // Only this randomly created session: never recursively delete or touch another session.
   for await(const [name,h] of dir.entries()){
    ck(h.kind==='file'&&/^encrypted-[a-f0-9-]{36}\.ccav$/.test(name),'RECEPTION-ELEMENT-INCONNU');
    await dir.removeEntry(name);await absent(dir,name);
   }
   await parent.removeEntry(session);await absent(parent,session,true);entries.clear();closed=true;
   return {temporaryEncryptedFilesRemoved:true};
  }finally{busy=false}
 }
 return {add,files,close,summary};
}

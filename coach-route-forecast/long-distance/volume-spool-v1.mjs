// R28U: private origin-local temporary file. No access to user-selected files.
// An exclusive origin lock lets the next attempt remove only abandoned files
// created by this module. No fallback to accumulating memory on failure.
const DIR='cyclocoach-volume-spool-v1',LOCK='cyclocoach-long-volume-spool-v1',namePattern=/^stage-[a-f0-9]{32}\.tmp$/;
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
const name=()=> 'stage-'+[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')+'.tmp';
async function locked({storage,locks,signal},fn){
 ck(typeof storage?.getDirectory==='function'&&typeof locks?.request==='function','ESPACE-TEMPORAIRE-INDISPONIBLE');
 ck(active(signal),'INTERROMPU');
 return locks.request(LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
  ck(lock,'ESPACE-TEMPORAIRE-OCCUPE');ck(active(signal),'INTERROMPU');
  const root=await storage.getDirectory(),dir=await root.getDirectoryHandle(DIR,{create:true});
  // No recursive deletion, no deletion of unexpected names or directories.
  let removed=0;for await(const [n,h] of dir.entries()){ck(active(signal),'INTERROMPU');if(h.kind==='file'&&namePattern.test(n)){await dir.removeEntry(n);removed++}}
  for await(const [n,h] of dir.entries())ck(!(h.kind==='file'&&namePattern.test(n)),'ESPACE-TEMPORAIRE-RESIDUEL');
  return fn(dir,removed);
 });
}
export async function cleanupVolumeSpool({explicit=false,storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks,signal}={}){
 ck(explicit===true,'CONSENTEMENT');return locked({storage,locks,signal},async(_dir,removed)=>({removed}));
}
// work may use the returned File only while the lock is held. It must not publish
// partial data or return the temporary File to other callers.
export async function withVolumeSpool(work,{explicit=false,storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks,signal}={}){
 ck(explicit===true&&typeof work==='function','CONSENTEMENT');
 return locked({storage,locks,signal},async(dir,removed)=>{
  const n=name();let made=false,writer=null,closed=false,bytes=0,index=0,expected=null,result,error=null;
  try{
   ck(active(signal),'INTERROMPU');
   const handle=await dir.getFileHandle(n,{create:true});made=true;writer=await handle.createWritable({keepExistingData:false});
   const spool={
    async append(piece,header){
     ck(active(signal)&&!closed&&writer&&piece instanceof Blob&&piece.size>0&&header?.index===index&&Number.isSafeInteger(header.totalBytes)&&header.totalBytes>0,'ESPACE-TEMPORAIRE-ORDRE');
     if(expected===null)expected=header.totalBytes;
     ck(expected===header.totalBytes&&bytes+piece.size<=expected,'ESPACE-TEMPORAIRE-TAILLE');
     await writer.write(piece);bytes+=piece.size;index++;ck(active(signal),'INTERROMPU');
    },
    async finish(total){
     ck(active(signal)&&!closed&&writer&&expected===total&&bytes===total&&bytes>0,'ESPACE-TEMPORAIRE-INCOMPLET');
     await writer.close();closed=true;
     const f=await handle.getFile();ck(f instanceof Blob&&f.size===bytes,'ESPACE-TEMPORAIRE-RELECTURE');return f;
    }
   };
   result=await work(spool);
   ck(closed,'ESPACE-TEMPORAIRE-INCOMPLET');
  }catch(e){error=e}
  // Cleanup also after auth failure, cancellation, quota errors or incomplete close.
  // If the process is killed, the next holder of the exclusive lock removes remnants.
  let cleanupError=null;
  if(writer&&!closed)try{await writer.abort()}catch(e){cleanupError=e}
  if(made)try{
   await dir.removeEntry(n);
   // Abort may fail if the writer is already closed, but removal and proof of absence
   // are what matters. Do not mask an operation error when the file is absent.
   try{await dir.getFileHandle(n);throw Error('ESPACE-TEMPORAIRE-RESIDUEL')}catch(e){if(e.name!=='NotFoundError')throw e}
   cleanupError=null;
  }catch(e){cleanupError=e}
  if(cleanupError)throw Error('ESPACE-TEMPORAIRE-NETTOYAGE',{cause:error??cleanupError});
  if(error)throw error;
  return {result,temporaryRemoved:true,abandonedRemoved:removed,bytes};
 });
}

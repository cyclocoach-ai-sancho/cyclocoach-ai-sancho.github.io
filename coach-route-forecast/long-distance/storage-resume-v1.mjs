// R28R additive storage adapter. Uses the exact R28G database and immutable stage
// implementation; does not change the R28P-pinned modules. Never deletes a journey.
import {journeyStore} from './storage-v1.mjs';
import {fingerprintOriginal,hashObject} from './original-v1.mjs';
import {checkpoint,restore} from './stages-v1.mjs';
const DB='cyclocoach-long-journeys-v1',ck=(b,m)=>{if(!b)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const guard=()=>({activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('LECTURE'))});
// Only commit the already-verified snapshot and its checkpoint together. No new DB
// may be created here, no overwrite of an existing checkpoint, compare-and-set meta.
async function commit(name,before,saved,signal){
 ck(!signal?.aborted,'INTERROMPU');
 const db=await new Promise((ok,no)=>{const r=indexedDB.open(name,1);let aborted=false;r.onupgradeneeded=()=>{r.transaction.abort()};r.onblocked=()=>{aborted=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(r.error??Error('BASE'));r.onsuccess=()=>{if(aborted)r.result.close();else ok(r.result)}});
 try{
  ck(!signal?.aborted,'INTERROMPU');db.onversionchange=()=>db.close();const t=db.transaction(['journeys','checkpoints'],'readwrite'),done=new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error??Error('TRANSACTION'))});done.catch(()=>{});
  const next={...before,status:'stored',sourceExhaustionDeclared:true,sourceDecodingProven:false};
  const cancel=()=>{try{t.abort()}catch{}};signal?.addEventListener('abort',cancel,{once:true});
  try{try{ck(!signal?.aborted,'INTERROMPU');const j=t.objectStore('journeys'),p=t.objectStore('checkpoints');ck(same(await req(j.get(before.id)),before)&&!await req(p.get(before.id)),'SAUVEGARDE-CONFLIT');if(saved)await req(p.add(saved,before.id));await req(j.put(next,before.id))}catch(e){try{t.abort()}catch{}await done.catch(()=>{});throw e}
  await done;return next;}finally{signal?.removeEventListener('abort',cancel)}
 }finally{db.close()}
}
export function resumableJourneyStore({dbName=DB}={}){
 const base=journeyStore({dbName});
 async function restoreSnapshot(stream,{explicit=false,resumeIncomplete=false,signal}={}){
  ck(explicit===true&&!signal?.aborted,'CONSENTEMENT');let id=null,ended=false,tail=null,count=0,progress=null;
  for await(const r of stream){
   ck(!signal?.aborted&&!ended,'INTERROMPU-OU-ENREGISTREMENT-SUPPLEMENTAIRE');
   if(!id){
    ck(r.kind==='original','ORIGINAL');const fp=await fingerprintOriginal(r.blob);ck(fp.digest===r.sourceDigest,'ORIGINAL-EMPREINTE');
    const key=await hashObject(['CCAI-long-journey-v1',fp.scheme,fp.digest,r.selection]),prior=await base.meta(key);
    ck(!prior||(resumeIncomplete===true&&prior.status==='building'),'SAUVEGARDE-EXISTANTE');
    ck(!signal?.aborted,'INTERROMPU');
    const started=await base.begin(r.blob,{selection:r.selection,explicit:true,exclusive:resumeIncomplete!==true});
    ck(started.id===key&&started.meta.status==='building'&&started.meta.selection===r.selection&&started.meta.originalDigest===fp.digest&&started.meta.originalScheme===fp.scheme&&started.meta.originalBytes===fp.bytes&&!await base.readProgress(key),'SAUVEGARDE-CONFLIT');
    id=key;continue;
   }
   if(r.kind==='stage'){
    // Replay every prefix record from zero; append() compares exact hashes and never
    // replaces an existing record. Count the input rather than the stored prefix.
    ck(r.stage?.body?.index===count&&r.stage.body.previousDigest===tail,'CHAINE');
    await base.append(id,r.stage,{explicit:true});count++;tail=r.stage.sha;
   }else{ck(r.kind==='end'&&r.stageCount===count&&r.tailDigest===tail&&count>0,'CHAINE');progress=r.progress;ended=true}
  }
  ck(id&&ended&&!signal?.aborted,'SAUVEGARDE-INCOMPLETE');
  let saved=null;
  if(progress){ck(progress.journey===id&&Number.isSafeInteger(progress.revision)&&progress.revision>=1,'REVISION');const s=await base.readStage(id,progress.token.stageIndex);ck(s,'ETAPE-ABSENTE');await restore(s,progress.token);saved={journey:id,revision:progress.revision,token:await checkpoint(s,progress.token.ordinal),...guard()}}
  const before=await base.audit(id);await base.original(id);
  ck(before.status==='building'&&before.stageCount===count&&before.tailDigest===tail&&!signal?.aborted,'SAUVEGARDE-CONFLIT');
  const next=await commit(dbName,before,saved,signal);
  if(saved)await base.readProgress(id);return next;
 }
 return {...base,restoreSnapshot,supportsExactResume:true};
}

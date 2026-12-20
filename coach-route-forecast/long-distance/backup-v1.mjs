// Encrypted portable backup of ONE original GPX, its deterministic selection and progress.
// Reuse the audited R22Q authenticated container; its 256 MiB byte ceiling is not a distance ceiling.
// Maps, FIT history, session bindings and coach settings are deliberately NOT in this format.
import {seal,unseal} from '../../supplement/container.mjs';
import {fingerprintOriginal,hashObject,ORIGINAL_SCHEME} from './original-v1.mjs';
import {verifySource} from './import-v1.mjs';
import {readGPXEvents} from './gpx-stream-v1.mjs';
import {partition,checkpoint,restore} from './stages-v1.mjs';
const schema='CCAI-long-backup-v1',enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),MAGIC=enc.encode('CCAILDB1'),MAX_HEADER=8192,MAX=256*1024**2;
const ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const guard=()=>({navigationAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const active=signal=>!signal?.aborted;
function shape(m){
 ck(m?.schema===schema&&hex(m.id)&&hex(m.originalDigest)&&m.originalScheme===ORIGINAL_SCHEME&&Number.isSafeInteger(m.originalBytes)&&m.originalBytes>0&&/^(track|route)-(0|[1-9]\d*)$/.test(m.selection)&&Number.isSafeInteger(m.stageCount)&&m.stageCount>0&&hex(m.tailDigest)&&Number.isSafeInteger(m.lastOrdinal)&&m.lastOrdinal>=0&&Number.isFinite(m.distanceM)&&m.distanceM>=0,'SAUVEGARDE-METADONNEES');
 ck(m.progress===null||(Number.isSafeInteger(m.progress?.revision)&&m.progress.revision>0&&m.progress.journey===m.id&&Number.isSafeInteger(m.progress.token?.stageIndex)&&m.progress.token.stageIndex>=0&&m.progress.token.stageIndex<m.stageCount&&Number.isSafeInteger(m.progress.token.ordinal)&&m.progress.token.ordinal>=0&&m.progress.token.ordinal<=m.lastOrdinal),'SAUVEGARDE-PROGRESSION');
 return m;
}
function asHeader(m){const raw=enc.encode(JSON.stringify(shape(m)));ck(raw.length<=MAX_HEADER,'SAUVEGARDE-ENTETE');const h=new Uint8Array(12);h.set(MAGIC);new DataView(h.buffer).setUint32(8,raw.length,true);return [h,raw]}
async function decode(blob){
 ck(blob.size>12&&blob.size<=MAX,'SAUVEGARDE-TAILLE');const h=new Uint8Array(await blob.slice(0,12).arrayBuffer());ck(MAGIC.every((v,i)=>h[i]===v),'SAUVEGARDE-FORMAT');const n=new DataView(h.buffer).getUint32(8,true);ck(n>0&&n<=MAX_HEADER&&12+n<blob.size,'SAUVEGARDE-ENTETE');
 const m=shape(JSON.parse(dec.decode(await blob.slice(12,12+n).arrayBuffer()))),original=blob.slice(12+n);
 ck(original.size===m.originalBytes,'SAUVEGARDE-TAILLE');return {m,original};
}
async function* records(original,m,signal){yield* partition(readGPXEvents(original,{selection:m.selection,signal}),{originalDigest:m.originalDigest,maxPoints:20000})}
// Full GPX-derived proof before any database write. No trust in serialized derived stages.
async function validate(original,m,signal,prefixStore=null,prefix=null){
 ck(active(signal),'INTERROMPU');const f=await fingerprintOriginal(original);ck(f.digest===m.originalDigest&&f.bytes===m.originalBytes&&await hashObject(['CCAI-long-journey-v1',f.scheme,f.digest,m.selection])===m.id,'SAUVEGARDE-IDENTITE');
 let count=0,last=null,distance=0,progress=null;
 for await(const s of records(original,m,signal)){ck(active(signal),'INTERROMPU');if(prefix&&count<prefix.stageCount){const existing=await prefixStore.readStage(m.id,count);ck(existing?.sha===s.sha,'SAUVEGARDE-PREFIXE-DIVERGENT')}if(m.progress?.token.stageIndex===count){await restore(s,m.progress.token);progress={journey:m.id,revision:m.progress.revision,token:await checkpoint(s,m.progress.token.ordinal),...guard()}}distance+=s.body.distanceM;last=s;count++}
 ck(active(signal)&&count===m.stageCount&&last?.sha===m.tailDigest&&last?.body.lastOrdinal===m.lastOrdinal&&distance===m.distanceM&&(!m.progress||progress),'SAUVEGARDE-SOURCE');
 if(prefix){ck(prefix.stageCount<=count&&JSON.stringify(await prefixStore.meta(m.id))===JSON.stringify(prefix),'SAUVEGARDE-PREFIXE-CONFLIT');await prefixStore.original(m.id);if(prefix.stageCount)await prefixStore.audit(m.id);ck(!await prefixStore.readProgress(m.id),'SAUVEGARDE-PREFIXE-CONFLIT')}
 return progress;
}
export async function exportJourneyBackup(store,id,password,{explicit=false,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const before=await store.meta(id);ck(before?.status==='stored','SAUVEGARDE-INCOMPLETE');
 await verifySource(store,id,{signal});const original=await store.original(id),saved=await store.readProgress(id);
 const m={schema,id:before.id,originalDigest:before.originalDigest,originalScheme:before.originalScheme,originalBytes:before.originalBytes,selection:before.selection,stageCount:before.stageCount,tailDigest:before.tailDigest,lastOrdinal:before.lastOrdinal,distanceM:before.distanceM,progress:saved};
 const header=asHeader(m);ck(header.reduce((n,b)=>n+b.byteLength,0)+original.size<=MAX,'SAUVEGARDE-TAILLE-CONTENEUR');
 const file=await seal(new Blob([...header,original]),password,{active:()=>active(signal),progress});
 ck(active(signal)&&JSON.stringify(await store.meta(id))===JSON.stringify(before)&&JSON.stringify(await store.readProgress(id))===JSON.stringify(saved),'SAUVEGARDE-CONFLIT');
 return file;
}
export async function restoreJourneyBackup(store,file,password,{explicit=false,resumeIncomplete=false,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const {m,original}=await decode(await unseal(file,password,{active:()=>active(signal),progress}));
 const prior=await store.meta(m.id);
 ck(!prior||(resumeIncomplete===true&&store.supportsExactResume===true&&prior.status==='building'),'SAUVEGARDE-EXISTANTE');
 if(prior)ck(prior.originalDigest===m.originalDigest&&prior.originalScheme===m.originalScheme&&prior.originalBytes===m.originalBytes&&prior.selection===m.selection,'SAUVEGARDE-PREFIXE-CONFLIT');
 const saved=await validate(original,m,signal,prior?store:null,prior);
 // Only a fully authenticated and reparsed file can start staging. Existing copies never overwritten.
 async function* snapshot(){yield {kind:'original',blob:original,selection:m.selection,sourceDigest:m.originalDigest};for await(const stage of records(original,m,signal)){ck(active(signal),'INTERROMPU');yield {kind:'stage',stage}}ck(active(signal),'INTERROMPU');yield {kind:'end',stageCount:m.stageCount,tailDigest:m.tailDigest,progress:saved}}
 const restored=await store.restoreSnapshot(snapshot(),{explicit:true,resumeIncomplete:resumeIncomplete===true&&store.supportsExactResume===true,signal});
 const proof=await verifySource(store,m.id);
 const read=await store.readProgress(m.id);
 ck(restored.id===m.id&&proof.sourceDecodingProven&&(saved?read?.journey===saved.journey&&read.revision===saved.revision&&JSON.stringify(read.token)===JSON.stringify({...saved.token,restored:true})&&read.navigationAuthorized===false&&read.activationAuthorized===false:read===null),'SAUVEGARDE-RELECTURE');
 return {meta:restored,proof,progress:await store.readProgress(m.id),mapsRequirePreparation:true,positionRequiresReconfirmation:true,...guard()};
}

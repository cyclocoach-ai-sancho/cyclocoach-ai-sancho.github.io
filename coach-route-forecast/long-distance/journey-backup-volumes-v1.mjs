// Additive large-volume journey adapter. R28S pins backup-v1, so that file remains
// unchanged. Reuse its GPX metadata schema and validation semantics, not its envelope.
import {createBackupVolumes,readBackupVolumes} from './backup-volumes-v1.mjs';
import {withVolumeSpool} from './volume-spool-v1.mjs';
import {fingerprintOriginal,hashObject,ORIGINAL_SCHEME} from './original-v1.mjs';
import {verifySource} from './import-v1.mjs';
import {readGPXEvents} from './gpx-stream-v1.mjs';
import {partition,checkpoint,restore} from './stages-v1.mjs';
const schema='CCAI-long-backup-v1';
const ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const guard=()=>({navigationAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const active=signal=>!signal?.aborted;
function shape(m){
 ck(m?.schema===schema&&hex(m.id)&&hex(m.originalDigest)&&m.originalScheme===ORIGINAL_SCHEME&&Number.isSafeInteger(m.originalBytes)&&m.originalBytes>0&&/^(track|route)-(0|[1-9]\d*)$/.test(m.selection)&&Number.isSafeInteger(m.stageCount)&&m.stageCount>0&&hex(m.tailDigest)&&Number.isSafeInteger(m.lastOrdinal)&&m.lastOrdinal>=0&&Number.isFinite(m.distanceM)&&m.distanceM>=0,'SAUVEGARDE-METADONNEES');
 ck(m.progress===null||(Number.isSafeInteger(m.progress?.revision)&&m.progress.revision>0&&m.progress.journey===m.id&&Number.isSafeInteger(m.progress.token?.stageIndex)&&m.progress.token.stageIndex>=0&&m.progress.token.stageIndex<m.stageCount&&Number.isSafeInteger(m.progress.token.ordinal)&&m.progress.token.ordinal>=0&&m.progress.token.ordinal<=m.lastOrdinal),'SAUVEGARDE-PROGRESSION');
 return m;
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
export async function* exportJourneyVolumes(store,id,password,{explicit=false,volumeBytes,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');const before=await store.meta(id);ck(before?.status==='stored','SAUVEGARDE-INCOMPLETE');
 await verifySource(store,id,{signal});const original=await store.original(id),saved=await store.readProgress(id);
 const m=shape({schema,id:before.id,originalDigest:before.originalDigest,originalScheme:before.originalScheme,originalBytes:before.originalBytes,selection:before.selection,stageCount:before.stageCount,tailDigest:before.tailDigest,lastOrdinal:before.lastOrdinal,distanceM:before.distanceM,progress:saved});
 const confirmFinish=async()=>ck(active(signal)&&JSON.stringify(await store.meta(id))===JSON.stringify(before)&&JSON.stringify(await store.readProgress(id))===JSON.stringify(saved),'SAUVEGARDE-CONFLIT');
 yield* createBackupVolumes(original,password,{explicit:true,volumeBytes,signal,progress,beforeFinish:async()=>{await confirmFinish();return m},confirmFinish});
}
export async function restoreJourneyVolumes(store,files,password,{explicit=false,resumeIncomplete=false,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 // Plaintext parts remain only in ephemeral Blob references, never in the journey
 // database until the authenticated close and full GPX check. Browser Blob backing
 // allocation is not guaranteed bounded, so Android memory still needs qualification.
 const parts=[],transport=await readBackupVolumes(files,password,{explicit:true,signal,progress,onPart:piece=>{parts.push(piece)}}),m=shape(transport.meta),original=new Blob(parts);
 return restoreDecoded(store,original,m,transport.totalBytes,{resumeIncomplete,signal});
}
async function restoreDecoded(store,original,m,totalBytes,{resumeIncomplete=false,signal}={}){
 ck(active(signal)&&original.size===m.originalBytes&&original.size===totalBytes,'SAUVEGARDE-TAILLE');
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

// Preferred large-volume restoration pilot: no aggregate decrypted parts array.
// The source File lives in origin-private storage, not a public download.
export async function restoreJourneyVolumesDisk(store,files,password,{explicit=false,resumeIncomplete=false,signal,progress=()=>{},storage,locks}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 const staged=await withVolumeSpool(async spool=>{
  const transport=await readBackupVolumes(files,password,{explicit:true,signal,progress,onPart:(piece,h)=>spool.append(piece,h)}),m=shape(transport.meta);
  const temporary=await spool.finish(transport.totalBytes);
  // Chromium may store an OPFS File as a reference to its backing file. Detach
  // the permanent Blob through the browser's native stream consumer BEFORE
  // passing it to IndexedDB. This is a whole-object materialization, not a
  // promise of constant total memory; no aggregate plaintext JS array.
  const original=await new Response(temporary.stream()).blob();
  ck(active(signal)&&original.size===temporary.size,'SAUVEGARDE-COPIE-PERMANENTE');
  return restoreDecoded(store,original,m,transport.totalBytes,{resumeIncomplete,signal});
 },{explicit:true,signal,storage,locks});
 // Proof AFTER removal of the temporary source: IndexedDB's permanent GPX
 // must remain independently readable, not a reference to the vanished file.
 const id=staged.result.meta.id,proof=await verifySource(store,id),saved=await store.readProgress(id);
 ck(proof.sourceDecodingProven&&JSON.stringify(saved)===JSON.stringify(staged.result.progress),'SAUVEGARDE-RELECTURE-APRES-NETTOYAGE');
 return {...staged.result,proof,temporaryRemoved:staged.temporaryRemoved,abandonedRemoved:staged.abandonedRemoved,stagedBytes:staged.bytes};
}

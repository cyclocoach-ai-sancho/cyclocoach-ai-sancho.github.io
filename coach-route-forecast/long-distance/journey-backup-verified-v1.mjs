// Encrypted portable backup of ONE original GPX, its deterministic selection and progress.
// Reuse the audited R22Q authenticated container; its 256 MiB byte ceiling is not a distance ceiling.
// Maps, FIT history, session bindings and coach settings are deliberately NOT in this format.
import {sealReadback,confirmSecret} from './verified-seal-v1.mjs';
import {createVerifiedBackupVolumes} from './backup-volumes-verified-v1.mjs';
import {ORIGINAL_SCHEME} from './original-v1.mjs';
import {verifySource} from './import-v1.mjs';
const schema='CCAI-long-backup-v1',enc=new TextEncoder(),MAGIC=enc.encode('CCAILDB1'),MAX_HEADER=8192,MAX=256*1024**2;
const ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const active=signal=>!signal?.aborted;
function shape(m){
 ck(m?.schema===schema&&hex(m.id)&&hex(m.originalDigest)&&m.originalScheme===ORIGINAL_SCHEME&&Number.isSafeInteger(m.originalBytes)&&m.originalBytes>0&&/^(track|route)-(0|[1-9]\d*)$/.test(m.selection)&&Number.isSafeInteger(m.stageCount)&&m.stageCount>0&&hex(m.tailDigest)&&Number.isSafeInteger(m.lastOrdinal)&&m.lastOrdinal>=0&&Number.isFinite(m.distanceM)&&m.distanceM>=0,'SAUVEGARDE-METADONNEES');
 ck(m.progress===null||(Number.isSafeInteger(m.progress?.revision)&&m.progress.revision>0&&m.progress.journey===m.id&&Number.isSafeInteger(m.progress.token?.stageIndex)&&m.progress.token.stageIndex>=0&&m.progress.token.stageIndex<m.stageCount&&Number.isSafeInteger(m.progress.token.ordinal)&&m.progress.token.ordinal>=0&&m.progress.token.ordinal<=m.lastOrdinal),'SAUVEGARDE-PROGRESSION');
 return m;
}
function asHeader(m){const raw=enc.encode(JSON.stringify(shape(m)));ck(raw.length<=MAX_HEADER,'SAUVEGARDE-ENTETE');const h=new Uint8Array(12);h.set(MAGIC);new DataView(h.buffer).setUint32(8,raw.length,true);return [h,raw]}
export async function exportVerifiedJourneyBackup(store,id,password,confirmation,{explicit=false,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');confirmSecret(password,confirmation);const before=await store.meta(id);ck(before?.status==='stored','SAUVEGARDE-INCOMPLETE');
 await verifySource(store,id,{signal});const original=await store.original(id),saved=await store.readProgress(id);
 const m={schema,id:before.id,originalDigest:before.originalDigest,originalScheme:before.originalScheme,originalBytes:before.originalBytes,selection:before.selection,stageCount:before.stageCount,tailDigest:before.tailDigest,lastOrdinal:before.lastOrdinal,distanceM:before.distanceM,progress:saved};
 const header=asHeader(m);ck(header.reduce((n,b)=>n+b.byteLength,0)+original.size<=MAX,'SAUVEGARDE-TAILLE-CONTENEUR');
 const {file,proof}=await sealReadback(new Blob([...header,original]),password,{active:()=>active(signal),progress});
 ck(active(signal)&&JSON.stringify(await store.meta(id))===JSON.stringify(before)&&JSON.stringify(await store.readProgress(id))===JSON.stringify(saved),'SAUVEGARDE-CONFLIT');
 return {file,proof};
}
export async function* exportVerifiedJourneyVolumes(store,id,password,confirmation,{explicit=false,volumeBytes,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');confirmSecret(password,confirmation);const before=await store.meta(id);ck(before?.status==='stored','SAUVEGARDE-INCOMPLETE');
 await verifySource(store,id,{signal});const original=await store.original(id),saved=await store.readProgress(id);
 const m=shape({schema,id:before.id,originalDigest:before.originalDigest,originalScheme:before.originalScheme,originalBytes:before.originalBytes,selection:before.selection,stageCount:before.stageCount,tailDigest:before.tailDigest,lastOrdinal:before.lastOrdinal,distanceM:before.distanceM,progress:saved});
 const confirmFinish=async()=>ck(active(signal)&&JSON.stringify(await store.meta(id))===JSON.stringify(before)&&JSON.stringify(await store.readProgress(id))===JSON.stringify(saved),'SAUVEGARDE-CONFLIT');
 yield* createVerifiedBackupVolumes(original,password,confirmation,{explicit:true,volumeBytes,signal,progress,beforeFinish:async()=>{await confirmFinish();return m},confirmFinish});
}

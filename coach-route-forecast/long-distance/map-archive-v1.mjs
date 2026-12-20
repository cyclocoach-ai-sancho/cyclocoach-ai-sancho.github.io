// Adapter for the existing R19F archive format. A bounded archive is not a nationwide limit.
import {inspectBundle,DEFAULT_MAX_BUNDLE} from '../../coach-map-review/legacy/banc-r19g-import-catalogue/bundle.mjs';
import {revisionKey} from './map-catalog-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
export async function inspectArchive(blob,{expectedArchiveSha,signal}={}){
 ck(blob instanceof Blob&&blob.size>0&&blob.size<=DEFAULT_MAX_BUNDLE&&/^[a-f0-9]{64}$/.test(expectedArchiveSha??'')&&!signal?.aborted,'ARCHIVE-PARAMETRES');
 const raw=await blob.arrayBuffer(),sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('');ck(sha===expectedArchiveSha,'ARCHIVE-EMPREINTE');
 const inspection=await inspectBundle(raw,{signal});const revision=await revisionKey(inspection.records[0].meta);
 for(const r of inspection.records)ck(await revisionKey(r.meta)===revision,'ARCHIVE-REVISIONS');
 return {sha,revision,records:inspection.records,sourceAuthenticityProven:false,navigationAuthorized:false};
}
// Explicit per-pack atomic installation. If interrupted, only complete packs remain;
// replay exact archive safely. No all-archive-complete claim until return.
export async function installArchive(catalog,blob,{expectedArchiveSha,explicit=false,signal}={}){
 ck(explicit===true,'ARCHIVE-CONSENTEMENT');const checked=await inspectArchive(blob,{expectedArchiveSha,signal});let installed=0,reused=0;
 for(const r of checked.records){ck(!signal?.aborted,'ARCHIVE-INTERROMPUE');const x=await catalog.install(r.raw,{explicit:true,expectedSha:r.meta.sha256});ck(x.revision===checked.revision,'ARCHIVE-REVISION');if(x.alreadyPresent)reused++;else installed++}
 ck(!signal?.aborted,'ARCHIVE-INTERROMPUE');return {revision:checked.revision,archiveSha:checked.sha,packCount:checked.records.length,installed,reused,archiveInstallationCompleted:true,sourceAuthenticityProven:false,navigationAuthorized:false,activationAuthorized:false}
}

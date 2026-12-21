// R32I: advisory preflight only. No deletion, persistent-storage request, or global size limit.
import {DATABASES,LOCAL_KEYS} from './inventory-v3.mjs';
const MiB=1048576;
export const LARGE_WARNING_BYTES=100*MiB,SPACE_RESERVE_BYTES=64*MiB;
const size=x=>Number.isSafeInteger(x)&&x>=0;
const known=new Map(DATABASES.map(d=>[d.name,new Set(d.stores)]));
const reconstructible=new Set(['cyclocoach-r27m-map-pilot-v1/map','cyclocoach-map-catalog-v1/payloads','cyclocoach-map-catalog-v4-v1/payloads']);
// Metadata/revision identity, personal choices, historical originals and mixed records are kept.
// Candidate means potential, NOT permission to omit: exact re-acquisition and dependencies unproved.
export function backupDataClass(database,store){
 if(!known.get(database)?.has(store))return 'keep-unclassified';
 return reconstructible.has(database+'/'+store)?'map-reconstruction-candidate':'keep';
}
export function summarizeBackupFrames(frames,local=[]){
 const out={keepBytes:0,mapCandidateBytes:0,unclassifiedBytes:0,keepRows:0,mapCandidateRows:0,unclassifiedRows:0,localKeys:0,omissionAuthorized:false};
 if(!Array.isArray(frames)||!Array.isArray(local))throw Error('INVENTAIRE');
 for(const f of frames){
  if(!size(f?.bytes))throw Error('TAILLE');
  const k=backupDataClass(f.database,f.store),p=k==='map-reconstruction-candidate'?'mapCandidate':k==='keep-unclassified'?'unclassified':'keep';
  out[p+'Bytes']+=f.bytes;out[p+'Rows']++;if(!size(out[p+'Bytes']))throw Error('TAILLE');
 }
 if(new Set(local).size!==local.length||local.some(k=>!LOCAL_KEYS.includes(k)))throw Error('REGLAGE');
 out.localKeys=local.length;return out;
}
// Selected encrypted intake is already counted in estimate. Two further copies (clear
// temporary spool and isolated database) + margin is an advisory model, not an upper bound.
// Unknown quota/persistence stays unknown. Never infer Android memory from disk quota.
export function assessRestoreBudget({encryptedBytes,usage,quota,persisted=null}={}){
 if(!size(encryptedBytes))throw Error('TAILLE-RECEPTION');
 const known=size(usage)&&size(quota)&&usage<=quota&&quota>0;
 const free=known?quota-usage:null,estimate=2*encryptedBytes+SPACE_RESERVE_BYTES;
 if(!size(estimate))throw Error('TAILLE-ESTIMATION');
 const volumeWarning=encryptedBytes>=LARGE_WARNING_BYTES,spaceWarning=known&&free<estimate;
 return {encryptedBytes,usage:known?usage:null,quota:known?quota:null,availableEstimateBytes:free,additionalEstimateBytes:estimate,
  persisted:typeof persisted==='boolean'?persisted:null,volumeWarning,spaceWarning,quotaUnknown:!known,
  estimatedOnly:true,limitEnforced:false,activationAuthorized:false};
}
export async function inspectRestoreBudget(encryptedBytes,storage=globalThis.navigator?.storage){
 let e={},p=null;try{e=await storage?.estimate?.()??{}}catch{}try{p=await storage?.persisted?.()??null}catch{}
 return assessRestoreBudget({encryptedBytes,usage:e.usage,quota:e.quota,persisted:p});
}
export function restoreBudgetMessage(r){
 if(!r.encryptedBytes)return '';
 const mio=x=>Math.ceil(x/MiB)+' Mio';
 return [r.volumeWarning?'Sauvegarde volumineuse : laisse la page ouverte et prévois du temps.':'',
 r.quotaUnknown?'Espace disponible inconnu.':`Espace estimé : ${mio(r.availableEstimateBytes)} ; besoin supplémentaire indicatif : ${mio(r.additionalEstimateBytes)}.`,
 r.spaceWarning?'Espace estimé insuffisant : risque d’échec. Ne supprime pas tes données actuelles.':'',
 r.persisted===true?'Stockage persistant déclaré par Chrome (sans garantie de conservation).':r.persisted===false?'Stockage persistant non accordé.':'Persistance non confirmée.',
 'L’estimation ne garantit ni l’espace réel ni la mémoire disponible.'].filter(Boolean).join(' ');
}

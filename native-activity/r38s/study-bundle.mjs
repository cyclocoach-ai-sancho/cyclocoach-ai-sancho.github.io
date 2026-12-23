// A single optional private comparison file, read only in memory at STOP.
// A matching internal pin is an integrity check, not a signature or legal proof.
import {canonicalV4,digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const MAX_STUDY_BYTES=8*1024*1024;
export async function readStudyBundle(file,{explicit=false,signal}={}){
 ck(explicit===true&&file instanceof Blob&&file.size>0&&file.size<=MAX_STUDY_BYTES,'FICHIER-ETUDE-TAILLE-OU-CONSENTEMENT');ck(!signal?.aborted,'INTERROMPU');
 let x;try{x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))}catch{throw Error('FICHIER-ETUDE-JSON')}
 ck(!signal?.aborted,'INTERROMPU');ck(x?.schema==='R38T-private-study-bundle-v1'&&x.navigationAuthorized===false&&hex(x.expectedRecipeSha)&&x.recipe?.schema==='R38S-study-recipe-v1'&&x.recipe.navigationAuthorized===false,'FICHIER-ETUDE-SCHEMA');
 const d=x.reference;ck(d?.source==='generated'&&d.navigationAuthorized===false&&d.item?.type==='trace'&&d.item.segments?.length===1&&Array.isArray(d.item.segments[0])&&d.item.segments[0].length<=10000&&Array.isArray(d.selectedEdges)&&d.selectedEdges.length===d.item.segments[0].length-1&&typeof d.pack==='string'&&typeof d.manifest==='string'&&hex(d.expectedManifestSha)&&hex(d.expectedTraceSha)&&typeof d.expectedRevision==='string','FICHIER-ETUDE-REFERENCE');
 ck(x.recipe.expectedTraceSha===d.expectedTraceSha&&x.recipe.expectedManifestSha===d.expectedManifestSha&&x.recipe.expectedRevision===d.expectedRevision&&await digestText(canonicalV4(x.recipe))===x.expectedRecipeSha,'FICHIER-ETUDE-EMPREINTE');
 let records;try{records=JSON.parse(d.manifest).body.records}catch{throw Error('FICHIER-ETUDE-MANIFESTE')}ck(Array.isArray(records)&&records.length===1&&typeof records[0].id==='string','FICHIER-ETUDE-MANIFESTE');ck(!signal?.aborted,'INTERROMPU');
 // Pin the bytes of exactly the one imported pack. No fetch, no IDB, no
 // installation, and no dynamic object supplied by file is executable.
 const pack=d.pack,id=records[0].id,revision=d.expectedRevision;
 const options={item:d.item,selectedEdges:d.selectedEdges,manifest:d.manifest,expectedManifestSha:d.expectedManifestSha,expectedRevision:revision,expectedTraceSha:d.expectedTraceSha,source:'generated',explicit:true,catalog:{readPack:async(rev,key)=>rev===revision&&key===id?{raw:pack}:null}};
 return {options,recipe:x.recipe,expectedRecipeSha:x.expectedRecipeSha};
}
export function summarizeStudy(r){
 ck(r?.schema==='R38S-stopped-direction-study-v1'&&r.status==='STUDY-ONLY'&&r.sourceRechecked===true&&r.sourceWritten===false&&r.navigationAuthorized===false&&r.voiceAllowed===false,'ETUDE-NON-VERIFIEE');
 const vals=[r.candidateCount,r.windowsObserved,r.approaches,r.imminent,r.passagesObserved,r.stats?.distinctUsableFixes];ck(vals.every(v=>Number.isSafeInteger(v)&&v>=0),'ETUDE-COMPTEURS');
 return 'Relecture GPS rétrospective : '+r.stats.distinctUsableFixes+' positions utilisables · '+r.windowsObserved+'/'+r.candidateCount+' fenêtres observées · '+r.approaches+' intentions d’anticipation · '+r.imminent+' intentions imminentes · '+r.passagesObserved+' passages projetés. '+(r.windowsObserved===0?'Aucune fenêtre observée ; parcours non corroboré ou GPS insuffisant. ':'')+'Aucun guidage réel, ni son joué. Les restrictions restent non résolues.';
}

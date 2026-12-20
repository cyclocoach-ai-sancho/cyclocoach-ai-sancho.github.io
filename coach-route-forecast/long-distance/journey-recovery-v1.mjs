// Additive diagnostic. Does not select, restore, delete, advance progress or write a journey.
import {verifySource} from './import-v1.mjs';
import {partition} from './stages-v1.mjs';
import {readGPXEvents} from './gpx-stream-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},hex=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
const guards=()=>({navigationAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const active=signal=>!signal?.aborted;
export async function inspectJourneyRecovery(store,id,{explicit=false,signal}={}){
 ck(explicit===true&&active(signal)&&hex(id),'CONSENTEMENT-OU-IDENTITE');
 const before=await store.meta(id);if(!before)return {id,status:'ABSENT',canAttemptExplicitResume:false,sourceDecodingProven:false,...guards()};
 ck(before.id===id&&['building','stored'].includes(before.status)&&Number.isSafeInteger(before.stageCount)&&before.stageCount>=0,'RECUPERATION-METADONNEES');
 // A committed journey may have lost the post-commit readback result in a process kill.
 // Rebuild proof from the persisted source, never trust the stored status alone.
 if(before.status==='stored'){
  const proof=await verifySource(store,id,{signal}),progress=await store.readProgress(id);
  ck(active(signal)&&JSON.stringify(await store.meta(id))===JSON.stringify(before),'RECUPERATION-CONFLIT');
  return {id,status:'STORED-REVERIFIED',stageCount:proof.stageCount,pointCount:proof.pointCount,sourceDecodingProven:true,originalVerified:true,progress,canAttemptExplicitResume:false,positionRequiresReconfirmation:true,...guards()};
 }
 const original=await store.original(id);ck(original instanceof Blob&&original.size===before.originalBytes,'RECUPERATION-ORIGINAL');
 if(before.stageCount>0)ck(JSON.stringify(await store.audit(id))===JSON.stringify(before),'RECUPERATION-CONFLIT');
 let matched=0;
 if(before.stageCount>0){
  for await(const expected of partition(readGPXEvents(original,{selection:before.selection,signal}),{originalDigest:before.originalDigest,maxPoints:20000})){
   ck(active(signal),'INTERROMPU');const actual=await store.readStage(id,matched);
   ck(actual?.sha===expected.sha,'RECUPERATION-PREFIXE-DIVERGENT');matched++;if(matched===before.stageCount)break;
  }
 }
 ck(matched===before.stageCount&&active(signal)&&!await store.readProgress(id)&&JSON.stringify(await store.meta(id))===JSON.stringify(before),'RECUPERATION-CONFLIT');
 return {id,status:'BUILDING-PREFIX-VERIFIED',matchedStageCount:matched,pointCount:before.lastOrdinal+1,originalVerified:true,sourceDecodingProven:false,canAttemptExplicitResume:true,positionRequiresReconfirmation:true,...guards()};
}

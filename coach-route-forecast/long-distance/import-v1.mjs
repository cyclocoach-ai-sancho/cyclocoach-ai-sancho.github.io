// Explicit, deterministic import of one selected GPX track/route. No activation.
import {readGPXEvents} from './gpx-stream-v1.mjs';
import {partition} from './stages-v1.mjs';
import {fingerprintOriginal} from './original-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const guard=()=>({activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
async function* stages(blob,selection,digest,signal){yield* partition(readGPXEvents(blob,{selection,signal}),{originalDigest:digest,maxPoints:20000})}
export async function verifySource(store,id,{signal}={}){
 const before=await store.audit(id),blob=await store.original(id);let count=0,last=null;
 for await(const expected of stages(blob,before.selection,before.originalDigest,signal)){const actual=await store.readStage(id,count);ck(actual?.sha===expected.sha,'SOURCE-PORTION-DIVERGENTE');last=expected;count++}
 ck(!signal?.aborted&&count===before.stageCount&&last?.sha===before.tailDigest&&last?.body.lastOrdinal===before.lastOrdinal,'SOURCE-INCOMPLETE');
 const after=await store.meta(id);ck(JSON.stringify(before)===JSON.stringify(after),'CONFLIT');
 return {id,originalDigest:before.originalDigest,stageCount:count,pointCount:before.lastOrdinal+1,sourceDecodingProven:true,scope:'GPX-selection-UTF8-v1',...guard()};
}
export async function importJourney(store,blob,{selection,explicit=false,signal}={}){
 ck(explicit===true&&!signal?.aborted&&/^(track|route)-(0|[1-9]\d*)$/.test(selection??''),'CONSENTEMENT-OU-SELECTION');
 const {id,meta}=await store.begin(blob,{selection,explicit:true});
 // Replay from the original after interruption; any already stored stage must match exactly.
 const original=await store.original(id),fingerprint=await fingerprintOriginal(original);ck(fingerprint.digest===meta.originalDigest,'ORIGINAL-EMPREINTE');
 for await(const stage of stages(original,selection,meta.originalDigest,signal)){ck(!signal?.aborted,'IMPORT-INTERROMPU');await store.append(id,stage,{explicit:true})}
 const proof=await verifySource(store,id,{signal});ck(!signal?.aborted,'IMPORT-INTERROMPU');
 const completed=await store.finish(id,{explicit:true,endOfInput:true});
 // R28G persisted metadata still deliberately does not claim decoding proof; reacquire proof on demand.
 return {meta:completed,proof,...guard()};
}

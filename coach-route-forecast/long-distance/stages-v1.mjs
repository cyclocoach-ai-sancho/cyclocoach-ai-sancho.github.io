// Logical staging for a multi-day itinerary. Accepts a stream of decoded point events.
// No total distance or stage-count ceiling; bounded working set per stage.
// Original GPX byte preservation and streaming XML decoding are separate, not implemented here.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v))))].map(x=>x.toString(16).padStart(2,'0')).join('');
const point=x=>{ck(Number.isFinite(x?.lat)&&Math.abs(x.lat)<=90&&Number.isFinite(x.lon)&&Math.abs(x.lon)<=180&&(x.ele===null||Number.isFinite(x.ele)),'POINT');return {lat:x.lat,lon:x.lon,ele:x.ele}};
const guards=()=>({activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
export async function* partition(events,{originalDigest,maxPoints=20000}={}){
 ck(hash(originalDigest)&&Number.isSafeInteger(maxPoints)&&maxPoints>=2&&maxPoints<=50000,'PARAMETRES');
 let rows=[],previous=null,previousDigest=null,index=0,ordinal=-1,firstOrdinal=0,reason='DEPART',distanceM=0;
 async function seal(){const body={schema:'CCAI-long-stage-v1',originalDigest,index,previousDigest,firstOrdinal,lastOrdinal:ordinal,reason,distanceM,points:rows};const sha=await digest(body);return {body,sha,...guards()}}
 for await(const e of events){const p=point(e);ck(typeof e.segmentStart==='boolean','SEGMENT');ck(ordinal>=0||e.segmentStart,'PREMIER-SEGMENT');
  if(rows.length){
   // A declared GPX break or spatial gap is never silently joined.
   const gap=metres(previous,p),breakReason=e.segmentStart?'SEGMENT-EXPLICITE':gap>250?'LACUNE':null;
   if(breakReason||rows.length===maxPoints){
    const stage=await seal();yield stage;previousDigest=stage.sha;index++;
    if(breakReason){rows=[];firstOrdinal=ordinal+1;reason=breakReason;distanceM=0}
    else {rows=[previous];firstOrdinal=ordinal;reason='CONTINUITE-TECHNIQUE';distanceM=0}
   }
   if(rows.length)distanceM+=gap;
  }
  ordinal++;rows.push(p);previous=p;
 }
 if(rows.length)yield await seal();
}
// Fingerprint verifies the precise staged object, and the checkpoint has the same source
// and chain revision. Actual location on reload must still be corroborated, never assumed.
export async function verifyStage(stage){ck(stage?.body?.schema==='CCAI-long-stage-v1'&&hash(stage.sha)&&hash(stage.body.originalDigest)&&await digest(stage.body)===stage.sha,'EMPREINTE');const b=stage.body;ck(Number.isSafeInteger(b.index)&&b.index>=0&&(b.index===0?b.previousDigest===null:hash(b.previousDigest))&&Number.isSafeInteger(b.firstOrdinal)&&Number.isSafeInteger(b.lastOrdinal)&&b.firstOrdinal>=0&&b.lastOrdinal-b.firstOrdinal+1===b.points.length&&b.points.length>0&&b.points.length<=50000,'STAGE');return b}
export async function checkpoint(stage,ordinal){const b=await verifyStage(stage);ck(Number.isSafeInteger(ordinal)&&ordinal>=b.firstOrdinal&&ordinal<=b.lastOrdinal,'POSITION');return {schema:'CCAI-long-checkpoint-v1',originalDigest:b.originalDigest,stageIndex:b.index,stageDigest:stage.sha,ordinal,requiresPositionReconfirmation:true,...guards()}}
export async function restore(stage,token){const b=await verifyStage(stage);ck(token?.schema==='CCAI-long-checkpoint-v1'&&token.originalDigest===b.originalDigest&&token.stageIndex===b.index&&token.stageDigest===stage.sha,'REVISION');const x=await checkpoint(stage,token.ordinal);return {...x,restored:true}}
export async function verifyNext(a,b){const x=await verifyStage(a),y=await verifyStage(b);ck(x.originalDigest===y.originalDigest&&y.index===x.index+1&&y.previousDigest===a.sha,'CHAINE');const connected=y.reason==='CONTINUITE-TECHNIQUE';ck(connected?y.firstOrdinal===x.lastOrdinal&&JSON.stringify(x.points.at(-1))===JSON.stringify(y.points[0]):y.firstOrdinal===x.lastOrdinal+1,'FRONTIERE');return {connected,requiresPositionReconfirmation:true,...guards()}}

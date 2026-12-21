// R32W: original FIT bytes + verified STOP. Match observations in UTC; a
// concordance is only a candidate, never route identity or an automatic merge.
import {checkEnvelope} from '../../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT,records} from '../../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {classifyActivity} from '../../migration/legacy/banc-r4p18/historique/a22v3--historique--activity.mjs';
import {qualify,selectGate} from '../../migration/legacy/banc-r8h-durees/timing.mjs';
import {observed} from '../../history-analysis/observed.mjs';
import {analyzeSlopesV2} from '../../history-slopes/slopes-v2.mjs';
import {verifyJournal,validateHeader} from '../r32r/journal.mjs';
import {nativeRollingStep} from '../r32v/altitude-native.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,integer=Number.isSafeInteger,inRange=(v,a,b)=>finite(v)&&v>=a&&v<=b;
export const FIT_EPOCH_MS=631065600000;
export const MATCH_RULES=Object.freeze({timeToleranceMs:2000,endpointToleranceMs:120000,minOverlap:.8,minPairs:60,minTravelM:300,minPairFraction:.8,minCloseFraction:.9,maxDistanceM:30,minSpanFraction:.8,maxFiles:16,maxNativeCandidates:32,maxFitRecords:200000});
const Q=MATCH_RULES, flags=()=>({automaticMerge:false,sourceModified:false,activationAuthorized:false,navigationAuthorized:false,gradeQualified:false,cadenceTarget:null});
const verifiedFits=new WeakMap();
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const coord=p=>inRange(p.lat,-90,90)&&inRange(p.lon,-180,180)&&!(p.lat===0&&p.lon===0);
const validTime=(t,start,end)=>integer(t)&&t>=start&&t<=end;
export async function inspectFitOriginal(bytes,{explicit=false,signal}={}){
 ck(explicit===true&&bytes instanceof Uint8Array&&bytes.length<=16*1024*1024,'FIT-CONSENTEMENT-OU-BUDGET');ck(!signal?.aborted,'INTERROMPU');
 const raw=bytes.slice(),buf=raw.buffer;checkEnvelope(buf);
 const m=readFIT(buf),s=m.filter(x=>x.global===18),r=records(m);ck(s.length===1&&r.length>0&&r.length<=Q.maxFitRecords,'FIT-SESSION-OU-BUDGET');
 const f=s[0].fields,kind=classifyActivity(m).type;ck(f[5]===2,'FIT-CYCLISME');
 const gate=selectGate(m),qual=qualify(m,kind,{gate}),startMs=FIT_EPOCH_MS+f[2]*1000,endMs=startMs+f[7],counts=new Map();
 let previous=-Infinity,ordered=true,missing=0;
 for(const p of r){if(!validTime(p.time,f[2],f[2]+Math.ceil(f[7]/1000))){missing++;continue}if(p.time<previous)ordered=false;previous=p.time;counts.set(p.time,(counts.get(p.time)??0)+1)}
 const points=r.filter(p=>counts.get(p.time)===1&&coord(p)).map(p=>({...p,at:FIT_EPOCH_MS+p.time*1000}));
 // A duplicate fix cannot contribute evidence; the precise original remains intact.
 const result=Object.freeze({schema:'CCAI-fit-original-review-v1',sha256:await hash(raw),kind,startMs,endMs,elapsedMs:f[7],timerMs:f[8],declaredDistanceM:inRange(f[9],0,0xfffffffe)?f[9]/100:null,
  declaredAscentM:inRange(f[22],0,30000)?f[22]:null,declaredDescentM:inRange(f[23],0,30000)?f[23]:null,recordCount:r.length,uniqueGpsRecords:points.length,
  duplicateTimestamps:[...counts.values()].filter(n=>n>1).length,missingOrInvalidTimestampRecords:missing,ordered:ordered&&qual.ordered,timingMode:gate.mode,crcVerified:true,...flags()});
 ck(!signal?.aborted,'INTERROMPU');verifiedFits.set(result,{raw,points,gate,qual});return result
}
function timeEvidence(h,f){const overlap=Math.max(0,Math.min(h.lastAt,f.endMs)-Math.max(h.startAt,f.startMs)),duration=h.lastAt-h.startAt;
 return {overlapMs:overlap,nativeFraction:duration>0?overlap/duration:0,fitFraction:overlap/f.elapsedMs,startDeltaMs:f.startMs-h.startAt,endDeltaMs:f.endMs-h.lastAt}}
function eligiblePoints(verified){let last=null;const byTime=new Map();
 for(const {event:e} of verified.rows){const step=nativeRollingStep(last,e);if(step){for(const x of [step.a,step.b])if(coord(x.gps))byTime.set(x.gps.timestamp,{...x.gps,heart:x.heart,cadence:x.cadence})}last=e}
 return [...byTime.values()].sort((a,b)=>a.timestamp-b.timestamp)}
const average=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
function pairs(native,fit){let j=0;const out=[];
 for(const a of native){while(j<fit.length&&fit[j].at<a.timestamp-Q.timeToleranceMs)j++;if(j>=fit.length)break;
  let best=-1,dt=Infinity;for(let k=j;k<fit.length&&fit[k].at<=a.timestamp+Q.timeToleranceMs;k++){const delta=Math.abs(fit[k].at-a.timestamp);if(delta<dt){best=k;dt=delta}}
  if(best<0)continue;const b=fit[best];j=best+1;out.push({a,b,d:metres(a,b),dt})
 }return out
}
function deltas(p,kind){const v=[];for(const {a,b} of p){if(a[kind]?.status!=='OBSERVED'||Math.abs(a[kind].timestamp-b.at)>2000)continue;const z=kind==='heart'?b.hr:b.cadence;if(inRange(z,kind==='heart'?35:0,kind==='heart'?220:200))v.push(z-a[kind].value)}
 return {pairedRecords:v.length,meanFitMinusNative:v.length>=60?average(v):null,meanAbsoluteDifference:v.length>=60?average(v.map(Math.abs)):null}}
export async function evaluateFitMatch(journal,fit,{signal}={}){
 const x=verifiedFits.get(fit);ck(x,'FIT-NON-VERIFIE');const v=await verifyJournal(journal.header,journal.rows);ck(v.header.status==='STOPPED','ACTIVITY-NOT-SAVED');ck(!signal?.aborted,'INTERROMPU');
 const h=v.header,time=timeEvidence(h,fit),base={nativeId:h.id,sourceHead:h.head,fitSha256:fit.sha256,time,...flags()};
 if(!time.overlapMs)return {...base,status:'DISTINCT-TIME'};
 if(fit.kind!=='road'||!fit.ordered||fit.duplicateTimestamps||fit.missingOrInvalidTimestampRecords||fit.timingMode!=='strict')return {...base,status:'REVIEW',reason:'FIT-ROUTE-OU-TEMPS-NON-QUALIFIE'};
 if(time.nativeFraction<Q.minOverlap||time.fitFraction<Q.minOverlap||Math.abs(time.startDeltaMs)>Q.endpointToleranceMs||Math.abs(time.endDeltaMs)>Q.endpointToleranceMs)return {...base,status:'REVIEW',reason:'COUVERTURE-TEMPORELLE'};
 const a=eligiblePoints(v),b=x.points.filter(p=>p.at>=h.startAt-Q.timeToleranceMs&&p.at<=h.lastAt+Q.timeToleranceMs),p=pairs(a,b),close=p.filter(z=>z.d<=Q.maxDistanceM);
 const span=close.length>1?close.at(-1).a.timestamp-close[0].a.timestamp:0;
 // Travel uses only actually accepted consecutive native rolling steps,
 // never a chord across gaps or pauses.
 let travel=0,last=null;const matched=new Set(close.map(z=>z.a.timestamp));
 for(const {event:e} of v.rows){const st=nativeRollingStep(last,e);if(st&&matched.has(st.a.gps.timestamp)&&matched.has(st.b.gps.timestamp))travel+=st.dx;last=e}
 const pairFraction=a.length&&b.length?Math.min(p.length/a.length,p.length/b.length):0,closeFraction=p.length?close.length/p.length:0;
 const fitSpan=close.length>1?close.at(-1).b.at-close[0].b.at:0;
 const spatial={nativeGpsRecords:a.length,fitGpsRecords:b.length,pairedRecords:p.length,closeRecords:close.length,pairFraction,closeFraction,meanDistanceM:average(p.map(z=>z.d)),maxTimeErrorMs:p.length?p.reduce((m,z)=>Math.max(m,z.dt),0):null,matchedNativeRollingDistanceM:travel,nativeSpanMs:span,fitSpanMs:fitSpan,heart:deltas(close,'heart'),cadence:deltas(close,'cadence')};
 const pass=p.length>=Q.minPairs&&pairFraction>=Q.minPairFraction&&closeFraction>=Q.minCloseFraction&&travel>=Q.minTravelM&&span>=time.overlapMs*Q.minSpanFraction&&fitSpan>=time.overlapMs*Q.minSpanFraction;
 return {...base,status:pass?'CONCORDANCE-CANDIDATE':'REVIEW',reason:pass?null:'PREUVES-SPATIO-TEMPORELLES-INSUFFISANTES',spatial}
}
// List every native journal with an overlapping UTC window; absence or
// unreadability is a blocker, not proof of distinct activity.
export async function reviewFitAgainstStore(store,fit,{explicit=false,signal}={}){
 ck(explicit===true&&verifiedFits.has(fit)&&typeof store?.list==='function'&&typeof store?.read==='function','CONSENTEMENT');
 const heads=await store.list();ck(Array.isArray(heads),'INVENTAIRE');const ids=new Set(),matches=[];
 for(const h of heads){validateHeader(h);ck(!ids.has(h.id),'INVENTAIRE-DOUBLON');ids.add(h.id);if(!timeEvidence(h,fit).overlapMs)continue;
  ck(matches.length<Q.maxNativeCandidates,'INVENTAIRE-BUDGET');ck(!signal?.aborted,'INTERROMPU');
  if(h.status!=='STOPPED'){matches.push({nativeId:h.id,status:'REVIEW',reason:'ACTIVITE-NON-CLOSE'});continue}
  const j=await store.read(h.id);ck(j?.header?.head===h.head&&j.header.id===h.id,'INVENTAIRE-CHANGE');matches.push(await evaluateFitMatch(j,fit,{signal}))
 }
 const one=matches.length===1&&matches[0].status==='CONCORDANCE-CANDIDATE';
 return {schema:'CCAI-fit-native-reconciliation-v1',fitSha256:fit.sha256,status:one?'UNIQUE-CANDIDATE':matches.length?'HOLD-REVIEW':'DISTINCT-TIME',candidate:one?matches[0]:null,matches,independentActivityAllowed:matches.length===0,requiresExplicitAssociation:one,countAsAdditionalActivity:matches.length===0,...flags()}
}
export function fitSportProfile(fit){
 const x=verifiedFits.get(fit);ck(x,'FIT-NON-VERIFIE');const m=observed(x.raw,fit.kind),s=analyzeSlopesV2(x.raw,fit.kind);
 return {source:'FIT-ORIGINAL',sha256:fit.sha256,kind:fit.kind,declared:{elapsedMs:fit.elapsedMs,timerMs:fit.timerMs,distanceM:fit.declaredDistanceM,ascentM:fit.declaredAscentM,descentM:fit.declaredDescentM},observations:m,slopes:s,gradeQualified:false,...flags()}
}

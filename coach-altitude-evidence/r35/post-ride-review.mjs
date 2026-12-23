// R35H — independent after-STOP read-only reviewer of the existing R32 journal
// and matching original FIT. No acquisition, persistence, or source promotion.
import {verifyJournal} from '../../native-activity/r32r/journal.mjs';
import {analyzeNativeActivity} from '../../native-activity/r32r/analysis.mjs';
import {nativeRollingStep} from '../../native-activity/r32v/altitude-native.mjs';
import {inspectFitOriginal,evaluateFitMatch,FIT_EPOCH_MS} from '../../native-activity/r32w/fit-reconciliation.mjs';
import {readFIT,records} from '../../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {COMPARISON_PILOTS} from './telemetry-comparison.mjs';
import {DIRECT_PILOT_LIMITS} from './direct-provider.mjs';

export const POST_RIDE_RULES=Object.freeze({timeToleranceMs:1000,positionToleranceM:10,recordedAgeMsExclusive:2000,minPairs:60});
const Q=POST_RIDE_RULES,ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,range=(x,a,b)=>finite(x)&&x>=a&&x<=b;
const coord=x=>range(x?.lat,-90,90)&&range(x?.lon,-180,180)&&!(x.lat===0&&x.lon===0);
const flags=()=>({sourceModified:false,automaticMerge:false,physicalQualified:false,gradeQualified:false,gradeReferenceIndependent:false,fitBarometricProvenanceVerified:false,duraDeviceIdentityVerified:false,endToEndLatencyVerified:false,packetLossMeasured:false,activationAuthorized:false,coachPrescriptionActive:false,navigationAuthorized:false,cadenceTarget:null,voiceAllowed:false});
const BLE_TIMESTAMP='ORIGINAL-BLE-NOTIFICATION-OR-EVENT-NOT-PHYSICAL-MEASUREMENT',GPS_TIMESTAMP='GPS-FIX-TIMESTAMP';
const specs=Object.freeze({
 heart:{unit:'bpm',source:'JOURNAL-HEART',timestampBasis:BLE_TIMESTAMP,candidate:e=>e.heart.status==='OBSERVED'?{at:e.heart.timestamp,value:e.heart.value}:null,reference:p=>range(p.hr,25,250)?p.hr:null},
 cadence:{unit:'rpm',source:'JOURNAL-CADENCE',timestampBasis:BLE_TIMESTAMP,candidate:e=>e.cadence.status==='OBSERVED'?{at:e.cadence.timestamp,value:e.cadence.value}:null,reference:p=>range(p.cadence,0,220)?p.cadence:null},
 speed:{unit:'m/s',source:'PHONE-GPS',timestampBasis:GPS_TIMESTAMP,candidate:e=>e.gps.status==='OBSERVED'&&range(e.gps.speedMps,Number.MIN_VALUE,25)?{at:e.gps.timestamp,value:e.gps.speedMps}:null,reference:p=>finite(p.speed)&&range(p.speed/3.6,0,25)?p.speed/3.6:null},
 altitude:{unit:'m',source:'PHONE-GPS-INDICATIVE',timestampBasis:GPS_TIMESTAMP,candidate:e=>e.gps.status==='OBSERVED'&&range(e.gps.altitudeM,-500,9000)&&range(e.gps.altitudeAccuracyM,Number.MIN_VALUE,DIRECT_PILOT_LIMITS.altitudeAccuracyM)?{at:e.gps.timestamp,value:e.gps.altitudeM}:null,reference:p=>range(p.alt,-500,9000)?p.alt:null}
});
const quantile=(x,q)=>x[Math.ceil(x.length*q)-1]??null;
const ratio=(a,b)=>b?a/b:null;
function metrics(deltas,pilot){
 const n=deltas.length,sufficient=n>=Q.minPairs,abs=deltas.map(Math.abs).sort((a,b)=>a-b);
 const p50=sufficient?quantile(abs,.5):null,p95=sufficient?quantile(abs,.95):null;
 return {pairs:n,bias:sufficient?deltas.reduce((a,b)=>a+b,0)/n:null,p50Absolute:p50,p95Absolute:p95,maxAbsolute:sufficient?abs.at(-1):null,
  proposedTolerance:{p50:pilot.p50,p95:pilot.p95,minPairs:Q.minPairs},pairedValuesWithinPilot:sufficient?p50<=pilot.p50&&p95<=pilot.p95:null};
}
// Count distinct, original measurements per field, including confirmed zero
// cadence. A repeated cached sample is not another physical observation.
function reviewField(events,fit,field,signal){
 let missing=0,tooOld=0,timePositionMismatch=0,repeated=0,conflicts=0,invalidFitValue=0,unpaired=0,ambiguous=0,lastMatched=-1,cursor=0;
 const s=specs[field],originals=new Map(),allValues=new Map(),poisoned=new Set(),deltas=[],ages=[];
 for(const e of events){
  ck(!signal?.aborted,'INTERRUPTED');
  const q=s.candidate(e);
  if(!q){missing++;continue}
  if(allValues.has(q.at)&&allValues.get(q.at)!==q.value&&!poisoned.has(q.at)){poisoned.add(q.at);conflicts++}
  else if(!allValues.has(q.at))allValues.set(q.at,q.value);
  const age=e.at-q.at;
  if(age<0||age>=Q.recordedAgeMsExclusive){tooOld++;continue}
  if(!coord(e.gps)||Math.abs(q.at-e.gps.timestamp)>Q.timeToleranceMs){timePositionMismatch++;continue}
  const old=originals.get(q.at);
  if(old){repeated++;continue}
  originals.set(q.at,{...q,age,gps:e.gps});
 }
 const distinct=[...originals.values()].filter(q=>!poisoned.has(q.at)).sort((a,b)=>a.at-b.at);
 for(const q of distinct){
  ck(!signal?.aborted,'INTERRUPTED');ages.push(q.age);
  while(cursor<fit.length&&fit[cursor].at<q.at-Q.timeToleranceMs)cursor++;
  let best=-1,dt=Infinity,tied=false;
  for(let i=Math.max(cursor,lastMatched+1);i<fit.length&&fit[i].at<=q.at+Q.timeToleranceMs;i++){
   const p=fit[i],diff=Math.abs(p.at-q.at);
   if(Math.abs(p.at-q.gps.timestamp)>Q.timeToleranceMs||!coord(p)||metres(q.gps,p)>Q.positionToleranceM)continue;
   if(diff<dt){best=i;dt=diff;tied=false}else if(diff===dt)tied=true;
  }
  if(best<0||tied){unpaired++;if(tied)ambiguous++;continue}
  lastMatched=best;
  const z=s.reference(fit[best]);
  if(z===null){invalidFitValue++;continue}
  deltas.push(q.value-z);
 }
 ages.sort((a,b)=>a-b);
 return {field,unit:s.unit,source:s.source,timestampBasis:s.timestampBasis,physicalMeasurementTimestampVerified:false,eligibleRollingSampleEvents:events.length,missingOrUnusable:missing,recordedAgeTooOld:tooOld,timePositionMismatch,repeatedEligibleEvents:repeated,conflictingOriginals:conflicts,distinctEligibleOriginals:distinct.length,
  unpaired,ambiguous,missingOrInvalidFitValue:invalidFitValue,pairedEventFraction:ratio(deltas.length,events.length),pairedOriginalFraction:ratio(deltas.length,distinct.length),recordedAgeP95Ms:quantile(ages,.95),recordedAgeMaxMs:ages.at(-1)??null,
  status:deltas.length>=Q.minPairs?'DESCRIPTIVE-PAIRED-VALUES':'INSUFFICIENT-PAIRED-VALUES',...metrics(deltas,COMPARISON_PILOTS[field])};
}
export async function reviewSavedDirectTelemetry(journal,fitBytes,{explicit=false,atRest=false,mode,signal}={}){
 ck(explicit===true&&atRest===true&&mode==='FREE-GPS'&&fitBytes instanceof Uint8Array,'AFTER-STOP-REVIEW-CONSENT');
 ck(!signal?.aborted,'INTERRUPTED');
 const raw=fitBytes.slice(),v=await verifyJournal(journal.header,journal.rows);
 ck(v.header.status==='STOPPED','STOP-REQUIRED');
 const f=await inspectFitOriginal(raw,{explicit:true,signal}),match=await evaluateFitMatch(v,f,{signal});
 const base={mode,fixture:v.header.provenance==='FIXTURE',sourceHead:v.header.head,fitSha256:f.sha256,fitCrcVerified:true,matchStatus:match.status,reference:'MATCHED-FIT-CANDIDATE-NOT-INDEPENDENT-ROAD-REFERENCE',...flags()};
 if(match.status!=='CONCORDANCE-CANDIDATE')return {...base,status:'MATCH-REVIEW',reason:match.reason??match.status,fields:null,counters:null};
 const fit=records(readFIT(raw.buffer)).map(p=>({...p,at:FIT_EPOCH_MS+p.time*1000}));
 // Same rolling-interval rule as R32R/V/W. Include each endpoint once;
 // no stationary comparison, no bridge across pause, interruption or gaps.
 const endpoints=new Map();let previous=null;
 for(const {event:e} of v.rows){
  ck(!signal?.aborted,'INTERRUPTED');const step=nativeRollingStep(previous,e);previous=e;
  if(step){endpoints.set(step.a.at,step.a);endpoints.set(step.b.at,step.b)}
 }
 const events=[...endpoints.values()].sort((a,b)=>a.at-b.at),fields={};
 for(const field of Object.keys(specs))fields[field]=reviewField(events,fit,field,signal);
 const a=await analyzeNativeActivity(v.header,v.rows);ck(!signal?.aborted,'INTERRUPTED');
 // Native times, observed partial statistics, and FIT session declarations
 // shown separately, never presumed to share pause/auto-pause/speed semantics.
 return {...base,status:'DESCRIPTIVE-POST-STOP',scope:'ACCEPTED-ROLLING-ENDPOINTS-ONLY',
  fields,counters:{
   native:{elapsedMs:a.elapsedMs,recordingMs:a.recordingMs,pausedMs:a.pausedMs,interruptedMs:a.interruptedMs,observedRollingMs:a.rollingMs,unknownMotionMs:a.unknownMotionMs,observedDistanceM:a.observedDistanceM},
   fitDeclared:{elapsedMs:f.elapsedMs,timerMs:f.timerMs,distanceM:f.declaredDistanceM,ascentM:f.declaredAscentM,descentM:f.declaredDescentM},
   definitionsEquivalenceProven:false,fullDistanceCompared:false},grade:null,latencyReviewStatus:'UNAVAILABLE-NO-SEPARATE-MEASUREMENT-RECEIPT-CONSUMER-TIMESTAMPS',packetLossReviewStatus:'UNAVAILABLE-NO-EXPECTED-NOTIFICATION-SCHEDULE',
  ...flags()};
}

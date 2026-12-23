// R35C — synthetic comparison contract, after STOP; does not parse or certify FIT.
// Future adapters must bind real STOP journal and exact verified matching FIT
// (R32W/R34G). The Dura FIT is not an independent slope reference.
import {FIELDS} from './telemetry-contract.mjs';
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const ok=(b,msg)=>{if(!b)throw Error(msg)};
const own=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const pilot=(definition,p50,p95,unit,reference='FIT-SAME-RIDE')=>Object.freeze({definition,p50,p95,unit,reference,minimumPairs:60,timeToleranceMs:1000});
// THESE ARE PROPOSED COMPARISON THRESHOLDS, not measurement accuracy guarantees.
// They must be reviewed before collecting qualification evidence.
export const COMPARISON_PILOTS=Object.freeze({
 heart:pilot('INSTANT-HEART',3,5,'bpm'),
 cadence:pilot('INSTANT-CADENCE',2,3,'rpm'),
 speed:pilot('INSTANT-SPEED',1/3.6,2/3.6,'m/s'),
 altitude:pilot('RECORDED-ALTITUDE',3,8,'m'),
 // Grade compared to an independent road reference, never a FIT grade field
 // assumed equivalent to displayed grade. R31F and transition timing separate.
 grade:pilot('CURRENT-ROAD-GRADE',.5,1,'%', 'INDEPENDENT-ROAD-REFERENCE'),
 activeTime:pilot('ACTIVE-TIME-EXCLUDING-PAUSE',1,2,'s'),
 totalTime:pilot('TOTAL-INCLUDING-PAUSE',1,2,'s'),
 meanSpeed:pilot('MEAN-SPEED-DEFINED-SAME-TIMER',1/3.6,2/3.6,'m/s'),
 maxSpeed:pilot('MAX-SPEED-SAME-FILTER',1/3.6,2/3.6,'m/s')
});
const flags=()=>({simulationOnly:true,physicalQualified:false,gradeQualified:false,fitIndependentReferenceProven:false,referenceAccuracyCertified:false,activationAuthorized:false,cadenceTarget:null,voiceAllowed:false,navigationSource:'PHONE-GPS'});
const quantile=(xs,q)=>xs[Math.ceil(xs.length*q)-1]??null;
function validateSeries(xs,definition,unit,field){
 ok(Array.isArray(xs),'SERIES');
 for(let i=0;i<xs.length;i++){
  const x=xs[i];
  ok(own(x,['timestamp','value','definition','unit','segment'])&&ms(x.timestamp)&&(i===0||x.timestamp>xs[i-1].timestamp)&&Number.isFinite(x.value)&&x.value>=FIELDS[field].min&&x.value<=FIELDS[field].max&&typeof x.segment==='string'&&x.segment.length>0&&x.definition===definition&&x.unit===unit,'SAMPLE-DEFINITION-OR-CLOCK');
 }
}
export function compareFixtureAfterStop({field,fixtureOnly,stopped,matchingReference,referenceSource,observed,reference}={}){
 ok(fixtureOnly===true&&stopped===true&&matchingReference===true,'SYNTHETIC-STOP-MATCH-ONLY');
 ok(Object.hasOwn(FIELDS,field)&&Object.hasOwn(COMPARISON_PILOTS,field),'NO-PILOT-FOR-FIELD');
 const q=COMPARISON_PILOTS[field];
 // A real alignment would require the verified journal and matching original FIT,
 // plus an independent reference for grade; these booleans are synthetic only.
 if(referenceSource!==q.reference)return {status:'WRONG-REFERENCE',field,pairs:0,...flags()};
 validateSeries(observed,q.definition,q.unit,field);validateSeries(reference,q.definition,q.unit,field);
 const used=new Set(),diffs=[],signed=[];let cursor=0,lastMatched=-1,ambiguous=0,unpaired=0,maxDeltaMs=0;
 for(const x of observed){
  while(cursor<reference.length&&reference[cursor].timestamp<x.timestamp-q.timeToleranceMs)cursor++;
  let best=-1,bestDt=Infinity,tied=false;
  // Monotonic one-to-one pairing and same declared continuity segment.
  for(let i=Math.max(cursor,lastMatched+1);i<reference.length&&reference[i].timestamp<=x.timestamp+q.timeToleranceMs;i++){
   const y=reference[i],dt=Math.abs(x.timestamp-y.timestamp);
   if(y.segment!==x.segment||used.has(i))continue;
   if(dt<bestDt){best=i;bestDt=dt;tied=false}else if(dt===bestDt)tied=true;
  }
  if(best<0||tied){unpaired++;if(tied)ambiguous++;continue}
  used.add(best);lastMatched=best;const delta=x.value-reference[best].value;
  signed.push(delta);diffs.push(Math.abs(delta));maxDeltaMs=Math.max(maxDeltaMs,bestDt);
 }
 diffs.sort((a,b)=>a-b);const n=diffs.length,sufficient=n>=q.minimumPairs;
 const p50=sufficient?quantile(diffs,.5):null,p95=sufficient?quantile(diffs,.95):null,coverage=observed.length?n/observed.length:null;
 return {field,unit:q.unit,definition:q.definition,referenceSource,observations:observed.length,referenceRecords:reference.length,pairs:n,unpaired,ambiguous,coverage,maxPairOffsetMs:n?maxDeltaMs:null,
  bias:sufficient?signed.reduce((a,b)=>a+b,0)/n:null,p50Absolute:p50,p95Absolute:p95,maxAbsolute:sufficient?diffs.at(-1):null,
  proposedTolerance:{p50:q.p50,p95:q.p95,minimumPairs:q.minimumPairs},fixtureWithinPilot:sufficient&&p50<=q.p50&&p95<=q.p95,
  comparisonScope:'PAIRED-VALUES-ONLY-NOT-COVERAGE-GATE',status:sufficient?'DESCRIPTIVE-FIXTURE':'INSUFFICIENT-PAIRS',...flags()};
}
// Aggregates evaluated on same explicit interval and definition. Distance and
// elevation gain/loss methods are NOT automatically equivalent between devices.
const AGG=Object.freeze({
 distance:{unit:'m',relative:.02,absolute:20,definition:'DISTANCE-SAME-INTERVAL-METHOD'},
 elevationGain:{unit:'m',relative:.05,absolute:10,definition:'ELEVATION-GAIN-SAME-METHOD'},
 elevationLoss:{unit:'m',relative:.05,absolute:10,definition:'ELEVATION-LOSS-SAME-METHOD'}
});
export function compareFixtureAggregate({field,fixtureOnly,stopped,matchingReference,observed,reference}={}){
 ok(fixtureOnly===true&&stopped===true&&matchingReference===true&&Object.hasOwn(AGG,field),'FIXTURE-STOP-AGGREGATE');
 const q=AGG[field],valid=x=>own(x,['value','unit','definition','interval','method'])&&Number.isFinite(x.value)&&x.value>=0&&x.unit===q.unit&&x.definition===q.definition&&typeof x.interval==='string'&&x.interval.length>0&&typeof x.method==='string'&&x.method.length>0;
 if(!valid(observed)||!valid(reference)||observed.interval!==reference.interval||observed.method!==reference.method)return {status:'NOT-COMPARABLE',field,fixtureWithinPilot:false,...flags()};
 const delta=observed.value-reference.value,threshold=Math.max(q.absolute,q.relative*reference.value);
 return {field,status:'DESCRIPTIVE-FIXTURE',delta,unit:q.unit,relativeError:reference.value>0?delta/reference.value:null,proposedTolerance:threshold,fixtureWithinPilot:Math.abs(delta)<=threshold,...flags()};
}

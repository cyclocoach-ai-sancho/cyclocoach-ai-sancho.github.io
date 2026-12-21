// R32V — descriptive elevation of the actual verified free-GPS journal.
// The initial R32R analysis and its archived schema remain untouched.
import {verifyJournal,limits} from '../r32r/journal.mjs';
import {analyzeNativeActivity} from '../r32r/analysis.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {analysisBand,analysisInterval,labels,policyId} from '../../coach-altitude-evidence/grade-analysis-policy-v2.mjs';
export const NATIVE_RELIEF_RULES=Object.freeze({blockM:100,minBlockM:30,maxGrade:35,maxVerticalJumpM:8});
const Q=NATIVE_RELIEF_RULES,ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,validZ=z=>finite(z)&&z>=-500&&z<=9000;
const flags=()=>({gradeQualified:false,roadElevationProven:false,referenceIndependent:false,physicalAltitudeVerified:false,coachPrescriptionActive:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const metric=()=>({observedMs:0,sum:0});
function add(x,a,b,dt){if(a?.status==='OBSERVED'&&b?.status==='OBSERVED'&&b.timestamp>a.timestamp){x.observedMs+=dt;x.sum+=(a.value+b.value)*dt/2}}
function finalizeMetric(x,sufficient){return {observedMs:x.observedMs,mean:sufficient&&x.observedMs>=60000?x.sum/x.observedMs:null}}
function group(){return {blocks:0,distanceM:0,ms:0,riseM:0,stableM:0,stableMs:0,heart:metric(),cadence:metric(),positive:metric()}}
// Keep exactly R32R's observed rolling-distance acceptance. Not a total
// ride distance, no progress credited to a stationary or unobserved interval.
export function nativeRollingStep(a,b){
 if(a?.kind!=='SAMPLE'||b?.kind!=='SAMPLE')return null;
 const dt=b.at-a.at,ga=a.gps,gb=b.gps,fixDt=gb.timestamp-ga.timestamp;
 if(!(dt>0&&dt<=limits.maxSampleGapMs&&ga.status==='OBSERVED'&&gb.status==='OBSERVED'&&fixDt>0&&fixDt<=limits.maxSampleGapMs&&Math.abs(fixDt-dt)<=1000))return null;
 const dx=metres(ga,gb),speed=dx/(fixDt/1000);
 if(!finite(dx)||speed>limits.maxStepSpeedMps||ga.speedMps===null||gb.speedMps===null)return null;
 const predicted=(ga.speedMps+gb.speedMps)/2*fixDt/1000;
 if(Math.abs(dx-predicted)>Math.max(3,ga.accuracyM+gb.accuracyM)||ga.speedMps<1||gb.speedMps<1||dx<.5)return null;
 return {a,b,dt,dx}
}
function validHeightStep(x){const a=x.a.gps,b=x.b.gps;return validZ(a.altitudeM)&&validZ(b.altitudeM)&&Math.abs(b.altitudeM-a.altitudeM)<=Math.max(Q.maxVerticalJumpM,x.dx*Q.maxGrade/100)}
// Accuracy supplied by the device is not a certified deterministic error
// bound. The sum-of-errors envelope is a conservative *indicator*, only.
function indicativeInterval(block,grade,distance){
 const a=block[0].a.gps,b=block.at(-1).b.gps;
 if(!finite(a.altitudeAccuracyM)||a.altitudeAccuracyM<0||!finite(b.altitudeAccuracyM)||b.altitudeAccuracyM<0)return null;
 const dz=b.altitudeM-a.altitudeM,zError=a.altitudeAccuracyM+b.altitudeAccuracyM;
 const dError=block.reduce((n,x)=>n+x.a.gps.accuracyM+x.b.gps.accuracyM,0),dMin=distance-dError,dMax=distance+dError;
 if(!(dMin>0))return null;
 const extremes=[100*(dz-zError)/dMin,100*(dz-zError)/dMax,100*(dz+zError)/dMin,100*(dz+zError)/dMax],lower=Math.min(...extremes),upper=Math.max(...extremes);
 if(!finite(lower)||!finite(upper))return null;
 const x=analysisInterval({grade,lower,upper,maxAbs:Q.maxGrade});
 return {lower,upper,stableBand:x.stableBand,certifiedBounds:false}
}
export async function analyzeNativeAltitude(header,rows,{signal,includeRollingGeometry=false}={}){
 const active=()=>ck(!signal?.aborted,'INTERROMPU');active();const v=await verifyJournal(header,rows);ck(v.header.status==='STOPPED','ACTIVITY-NOT-SAVED');active();
 const base=await analyzeNativeActivity(v.header,v.rows);active();
 let rollingM=0,rollingMs=0,rawAltitudePoints=0,rawAccuracyPoints=0,observedPositionPoints=0,heightPairM=0,heightUsableM=0,rejectedJumpM=0,coarseGain=0,coarseLoss=0,classifiedM=0,classifiedMs=0,stableM=0,stableMs=0,shortM=0,implausibleM=0;
 const neutral={exactZeroM:0,underOnePositiveM:0,underOneNegativeM:0},groups=labels.map(group),windows=[],geometry=[];
 let block=[],length=0,last=null,geoRun=null;
 function flush(){
  if(!block.length)return;
  const d=length,ms=block.reduce((n,x)=>n+x.dt,0),start=block[0].a,end=block.at(-1).b,rise=end.gps.altitudeM-start.gps.altitudeM;
  if(d<Q.minBlockM-1e-6){shortM+=d;block=[];length=0;return}
  const grade=100*rise/d,band=analysisBand(grade,{maxAbs:Q.maxGrade});
  if(band.band===null){implausibleM+=d;block=[];length=0;return}
  const proxy=indicativeInterval(block,grade,d),x=groups[band.band];classifiedM+=d;classifiedMs+=ms;coarseGain+=Math.max(0,rise);coarseLoss+=Math.max(0,-rise);
  x.blocks++;x.distanceM+=d;x.ms+=ms;x.riseM+=rise;
  if(proxy?.stableBand===band.band){x.stableM+=d;x.stableMs+=ms;stableM+=d;stableMs+=ms}
  if(band.kind==='PLAT-0')neutral.exactZeroM+=d;else if(band.kind==='QUASI-PLAT-POSITIF')neutral.underOnePositiveM+=d;else if(band.kind==='QUASI-PLAT-NEGATIF')neutral.underOneNegativeM+=d;
  for(const s of block){
   add(x.heart,s.a.heart,s.b.heart,s.dt);add(x.cadence,s.a.cadence,s.b.cadence,s.dt);
   if(s.a.cadence.value>0&&s.b.cadence.value>0)add(x.positive,s.a.cadence,s.b.cadence,s.dt)
  }
  windows.push({startAt:start.at,endAt:end.at,distanceM:d,observedMs:ms,rawGrade:grade,band:band.band,kind:band.kind,deltaAltitudeM:rise,indicativeInterval:proxy,gradeQualified:false});
  block=[];length=0
 }
 const point=e=>({lat:e.gps.lat,lon:e.gps.lon,ele:null});
 for(const {event:e} of v.rows){
  active();if(e.kind==='SAMPLE'&&e.gps.status==='OBSERVED'){observedPositionPoints++;if(validZ(e.gps.altitudeM)){rawAltitudePoints++;if(finite(e.gps.altitudeAccuracyM))rawAccuracyPoints++}}
  const step=nativeRollingStep(last,e);
  if(!step){flush();geoRun=null;last=e;continue}
  rollingM+=step.dx;rollingMs+=step.dt;
  if(includeRollingGeometry){if(!geoRun){geoRun=[point(step.a)];geometry.push(geoRun)}geoRun.push(point(step.b))}
  if(validZ(step.a.gps.altitudeM)&&validZ(step.b.gps.altitudeM))heightPairM+=step.dx;
  if(!validHeightStep(step)){if(validZ(step.a.gps.altitudeM)&&validZ(step.b.gps.altitudeM))rejectedJumpM+=step.dx;flush();last=e;continue}
  heightUsableM+=step.dx;block.push(step);length+=step.dx;
  if(length>=Q.blockM-1e-6)flush();last=e
 }
 flush();active();
 ck(rollingMs===base.rollingMs&&Math.abs(rollingM-(base.observedDistanceM??0))<1e-6&&classifiedM<=heightUsableM+1e-6&&heightUsableM<=rollingM+1e-6&&stableM<=classifiedM+1e-6,'RELIEF-COVERAGE');
 const sum=groups.reduce((n,x)=>n+x.distanceM,0);ck(Math.abs(sum-classifiedM)<1e-6&&Math.abs(Object.values(neutral).reduce((a,b)=>a+b,0)-groups[1].distanceM)<1e-6,'RELIEF-GROUPS');
 const fraction=n=>rollingM>0?Math.max(0,Math.min(1,n/rollingM)):null;
 return {schema:'CCAI-native-relief-v1',id:v.header.id,sourceHead:v.header.head,source:'GPS-RECORDED-ALTITUDE',provenance:v.header.provenance,mode:'FREE-GPS',savedActivity:true,policyId,method:'R32V-uninterrupted-rolling-blocks-100m-v1',status:classifiedM?'DESCRIPTIVE-RELIEF':rollingM?'RELIEF-UNKNOWN':'NO-OBSERVED-ROLLING',
  observedRollingDistanceM:rollingM||null,observedRollingMs:rollingMs,totalDistanceM:null,unknownMotionMs:base.unknownMotionMs,observedPositionPoints,rawAltitudePoints,rawAccuracyPoints,rawAltitudePointCoverage:observedPositionPoints?rawAltitudePoints/observedPositionPoints:null,altitudePairDistanceM:heightPairM,altitudePairCoverage:fraction(heightPairM),usableAltitudeDistanceM:heightUsableM,usableAltitudeCoverage:fraction(heightUsableM),rejectedJumpDistanceM:rejectedJumpM,shortBlockDistanceM:shortM,implausibleBlockDistanceM:implausibleM,
  candidateSlopeDistanceM:classifiedM,candidateSlopeCoverage:fraction(classifiedM),unknownCandidateDistanceM:Math.max(0,rollingM-classifiedM),indicativeStableDistanceM:stableM,indicativeStableCoverage:fraction(stableM),unknownStableDistanceM:Math.max(0,rollingM-stableM),candidateSlopeMs:classifiedMs,indicativeStableMs:stableMs,
  observedCoarseAscentM:classifiedM?coarseGain:null,observedCoarseDescentM:classifiedM?coarseLoss:null,totalAscentM:null,totalDescentM:null,neutral,windows,
  groups:groups.map((x,i)=>{const enough=x.blocks>=3&&x.ms>=60000;return {id:i,label:labels[i],candidateBlocks:x.blocks,candidateDistanceM:x.distanceM,candidateMs:x.ms,indicativeStableDistanceM:x.stableM,indicativeStableMs:x.stableMs,fractionOfObservedRolling:fraction(x.distanceM),descriptiveDisplayable:enough,speedCandidateKmh:enough?3600*x.distanceM/x.ms:null,heart:finalizeMetric(x.heart,enough),cadence:finalizeMetric(x.cadence,enough),positiveCadence:finalizeMetric(x.positive,enough),vam:null,vamPerHeart:null}}),
  ...(includeRollingGeometry?{rollingGeometry:{type:'trace',segments:geometry}}:{}),analysisComplete:false,trainingAssessment:'NOT-APPLICABLE',...flags()}
}

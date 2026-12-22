// R34A. Local-only diagnostic; no production consumer, no target/voice/activation.
// The original FIT is not modified. A field altitude is NOT proof of barometric origin.
import {rebuildV4FromPacks} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {projectSourceWay,buildHistoryIndex,prepareTimedPair,matchHistoricalSample} from '../../coach-route-road-review/historical-practicability-v1.mjs';
import {coversBox} from '../../coach-route-forecast/long-distance/zone-windows-v1.mjs';
import {isPreparedGeoTiff,checkGeoTiffSegment,sampleGeoTiffXY,TIFF_RULES} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {analysisBand} from '../grade-analysis-policy-v2.mjs';
import {readPreviewGeometry,previewForPosition,PREVIEW_STUDY} from './route-grade-preview.mjs';
import {forward} from '../legacy/banc-r20e-axes-routiers/lambert93.mjs';
export const pilot=Object.freeze({minEdgeM:40,minCoverage:.90,endpointFraction:.05,minPassPoints:5,minDays:3,maxSpreadPP:2,maxDifferencePP:2,maxAbsGrade:30,maxGapS:5,maxSpeedMps:30,maxVerticalMps:5,maxSamplesPerRide:250000});
const P=pilot,ck=(v,m)=>{if(!v)throw Error(m)},finite=Number.isFinite,validZ=z=>finite(z)&&z>=-500&&z<=9000;
const directed=(a,b,w)=>a+':'+b+':'+w;
const median=arr=>{const a=[...arr].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
const extrema=a=>a.reduce(([lo,hi],x)=>[Math.min(lo,x),Math.max(hi,x)],[Infinity,-Infinity]);
const spread=a=>{const [lo,hi]=extrema(a);return hi-lo};
const flags=()=>({gradeQualified:false,roadIdentityProven:false,referenceIndependentProven:false,roadElevationProven:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
// Live admission remains false. These private object-identity tokens prevent
// a copied/edited JSON result or a stale map/history snapshot from driving a mask.
const masks=new WeakMap();
const refusalStates=new Set(['SOURCES-DISAGREE','HISTORICAL-INCONSISTENCY','CLASS-BOUNDARY-UNCERTAIN','LOCAL-BAND-DIFFERENCE']);
export const PERSONAL_ROUTE_STUDY=Object.freeze({stepM:8,maxSamples:250000,minFractionTolerance:1e-8});
const sources=new Set(['FIT-ALTITUDE-UNKNOWN','FIT-BAROMETRIC-DECLARED','FIT-MNT-CORRECTED']);
const dayOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
export async function preparePersonalEdgeStudy(raws,{maxIndexEntries=2500000,signal}={}){
 const active=()=>ck(!signal?.aborted,'INTERRUPTED');active();
 const {graph,source,descriptor}=await rebuildV4FromPacks(raws,{includeSource:true});active();
 const allowed=new Set(graph.edges.map(e=>directed(e.from,e.to,e.wayId))), byKey=new Map(),records=[];
 for(const w of source.ways)for(let i=1;i<w.nodes.length;i++){
  active();const a=graph.nodes.get(w.nodes[i-1]),b=graph.nodes.get(w.nodes[i]);if(!a||!b)continue;
  const r=[...projectSourceWay({properties:{osm_id:w.id,all_tags:w.tags},geometry:{type:'LineString',coordinates:[[a.lon,a.lat],[b.lon,b.lat]]}},source.dataset)][0];if(!r)continue;
  records.push(r);
  const old=byKey.get(r.key);if(old){old.ambiguous=true;continue}
  byKey.set(r.key,{...r,from:a.id,to:b.id,forward:allowed.has(directed(a.id,b.id,w.id)),reverse:allowed.has(directed(b.id,a.id,w.id)),ambiguous:false});
 }
 const index=buildHistoryIndex(records,{maxEntries:maxIndexEntries}), rides=new Set(), observations=new Map();
 const evaluations=new WeakMap();
 let acceptedPairM=0, withinMapPairM=0, matchedPairM=0, acceptedPasses=0, acceptedPassM=0, eligibleRideCount=0;
 function covered(a,b){const lat=[a.lat,b.lat],lon=[a.lon,b.lon];const d=10/110000,q=10/(110000*Math.cos((Math.max(...lat.map(Math.abs))+d)*Math.PI/180));if(!finite(q)||q<=0)return false;const box=[Math.min(...lat)-d,Math.min(...lon)-q,Math.max(...lat)+d,Math.max(...lon)+q];return source.boxes.some(x=>box[0]>=x[0]&&box[1]>=x[1]&&box[2]<=x[2]&&box[3]<=x[3])||coversBox(box,source.boxes)}
 function addRide(ride,{maxSamples=P.maxSamplesPerRide,signal:rideSignal}={}){
  ck(ride&&typeof ride.id==='string'&&ride.id.length>0&&ride.id.length<=200&&dayOK(ride.day)&&sources.has(ride.altitudeSource)&&Array.isArray(ride.segments)&&ride.segments.every(Array.isArray)&&Number.isSafeInteger(maxSamples)&&maxSamples>0,'RIDE');
  const result=(status,extra={})=>({status,...extra,...flags()});
  if(ride.activityKind!=='road')return result('NOT-ROAD');
  if(ride.altitudeSource==='FIT-MNT-CORRECTED')return result('NON-INDEPENDENT-SOURCE');
  if(rides.has(ride.id))return result('DUPLICATE');
  const counts=new Map();for(const seg of ride.segments)for(const p of seg)if(Number.isSafeInteger(p?.time))counts.set(p.time,(counts.get(p.time)??0)+1);
  let sampleCount=0,acceptedM=0,withinM=0,matchedM=0;const passes=[];
  // Runs are contiguous in the original records and in the projected segment,
  // never glued across an ambiguous/gapped record, loop, missing altitude or pause.
  let run=null;
  function flush(){
   if(run){
    const row=run.row,first=run.points[0],last=run.points.at(-1),lo=Math.min(first.f,last.f),hi=Math.max(first.f,last.f),distance=(hi-lo)*row.len;
    if(row.len>=P.minEdgeM&&hi-lo>=P.minCoverage&&lo<=P.endpointFraction&&hi>=1-P.endpointFraction&&run.points.length>=P.minPassPoints&&distance>=P.minEdgeM){
     const dir=run.direction==='forward'?1:-1,grade=100*(last.z-first.z)/distance*dir;
     // A mean on a near-full edge can hide local ramps. Half-run disagreement
     // is a descriptive heterogeneity guard, not a statistical error bound.
     const middle=run.points.reduce((a,b)=>Math.abs(b.f-(lo+hi)/2)<Math.abs(a.f-(lo+hi)/2)?b:a);
     const d1=Math.abs(middle.f-first.f)*row.len,d2=Math.abs(last.f-middle.f)*row.len;
     const g1=d1>0?100*(middle.z-first.z)/d1*dir:null,g2=d2>0?100*(last.z-middle.z)/d2*dir:null;
     if([grade,g1,g2].every(g=>finite(g)&&Math.abs(g)<=P.maxAbsGrade)&&Math.abs(g1-g2)<=P.maxSpreadPP)
      passes.push({key:row.key,day:ride.day,grade,lo,hi,direction:run.direction,source:ride.altitudeSource,observedM:distance});
    }
   }run=null;
  }
  for(const seg of ride.segments){
   for(let i=1;i<seg.length;i++){
    if(rideSignal?.aborted||signal?.aborted)return result('INTERRUPTED');const a=seg[i-1],b=seg[i],dt=b?.time-a?.time;
    if(!a||!b||counts.get(a.time)!==1||counts.get(b.time)!==1||!Number.isInteger(dt)||dt<1||dt>P.maxGapS||!validZ(a.alt)||!validZ(b.alt)||Math.abs(b.alt-a.alt)>P.maxVerticalMps*dt){flush();continue}
    const p=prepareTimedPair(a,b);
    if(p.status!=='SAMPLED'||p.lengthM<.5||p.lengthM>dt*P.maxSpeedMps){flush();continue}
    sampleCount+=p.samples.length;if(sampleCount>maxSamples)return result('SAMPLE-BUDGET');
    acceptedM+=p.lengthM;
    if(!covered(a,b)){flush();continue}
    withinM+=p.lengthM;
    const m=p.samples.map(s=>matchHistoricalSample(index,s));
    if(m.some(x=>x.status!=='UNIQUE-SOURCE-CHAIN'||!x.segmentObservation)){flush();continue}
    const obs=m.map(x=>x.segmentObservation),head=obs[0],row=byKey.get(head.segmentKey);
    if(!row||row.ambiguous||!row[head.direction]||obs.some(x=>x.segmentKey!==head.segmentKey||x.direction!==head.direction)){flush();continue}
    const forward=head.direction==='forward',first=forward?head.from:head.to,last=forward?obs.at(-1).to:obs.at(-1).from;
    if(obs.some((x,j)=>j>0&&Math.abs((forward?obs[j-1].to:obs[j-1].from)-(forward?x.from:x.to))*row.len>.01)||Math.abs(last-first)*row.len<.5){flush();continue}
    matchedM+=p.lengthM;
    if(!run||run.row!==row||run.direction!==head.direction||Math.abs(run.points.at(-1).f-first)*row.len>.01){flush();run={row,direction:head.direction,points:[{f:first,z:a.alt}]}}
    run.points.push({f:last,z:b.alt});
   }flush();
  }
  if(rideSignal?.aborted||signal?.aborted)return result('INTERRUPTED');
  // Atomic per activity; no partial history from aborted or bounded runs.
  rides.add(ride.id);eligibleRideCount++;acceptedPairM+=acceptedM;withinMapPairM+=withinM;matchedPairM+=matchedM;acceptedPasses+=passes.length;acceptedPassM+=passes.reduce((sum,p)=>sum+p.observedM,0);
  for(const p of passes){const list=observations.get(p.key)??[];list.push(p);observations.set(p.key,list)}
  return result('RECORDED',{acceptedM,withinM,matchedM,passes:passes.length});
 }
 function evaluate({terrain=null,explicitTerrain=false,maxCoverageChecks=TIFF_RULES.maxCoverageChecks,signal:readSignal}={}){
  ck(terrain===null||explicitTerrain===true&&isPreparedGeoTiff(terrain),'TERRAIN');ck(Number.isSafeInteger(maxCoverageChecks)&&maxCoverageChecks>=0&&maxCoverageChecks<=TIFF_RULES.maxCoverageChecks,'TERRAIN-BUDGET');
  let checks=0;const rows=[],statusCounts={},internalRows=new Map();const on=()=>ck(!readSignal?.aborted&&!signal?.aborted,'INTERRUPTED');
  const xy=(row,f)=>[row.a[0]+(row.b[0]-row.a[0])*f,row.a[1]+(row.b[1]-row.a[1])*f];
  function mnt(row,lo,hi){if(!terrain)return null;const a=xy(row,lo),b=xy(row,hi),c=checkGeoTiffSegment(terrain,...a,...b,{explicit:true,maxChecks:maxCoverageChecks-checks,signal:readSignal});checks+=c.checks;if(c.status!=='CANDIDATE')return null;const za=sampleGeoTiffXY(terrain,...a),zb=sampleGeoTiffXY(terrain,...b);return za.status==='CANDIDATE'&&zb.status==='CANDIDATE'?100*(zb.altitudeM-za.altitudeM)/((hi-lo)*row.len):null}
  for(const [key,passes] of observations){
   on();const row=byKey.get(key),days=new Map();for(const p of passes){const list=days.get(p.day)??[];list.push(p);days.set(p.day,list)}
   const perDay=[...days.values()].map(ps=>median(ps.map(p=>p.grade)));
   const personalGrade=median(perDay),declaredBarometric=passes.every(p=>p.source==='FIT-BAROMETRIC-DECLARED');
   let status='INSUFFICIENT-DAYS',terrainGrade=null,grade=null,diagnosticAgreement=false,fitMntStatus='NOT-COMPARED';
   if(days.size>=P.minDays){
    if(spread(perDay)>P.maxSpreadPP||[...days.values()].some(ps=>spread(ps.map(p=>p.grade))>P.maxSpreadPP))status='INCONSISTENT-FIT';
    else{
     // Even an unknown altitude source can be compared descriptively. It
     // cannot be promoted to a personal reference by such an agreement.
     terrainGrade=mnt(row,0,1);
     if(terrainGrade===null||!finite(terrainGrade)||Math.abs(terrainGrade)>P.maxAbsGrade)fitMntStatus='MNT-UNAVAILABLE';
     else{
      const comparisons=passes.map(p=>mnt(row,p.lo,p.hi));
      if(comparisons.some(x=>x===null||!finite(x)||Math.abs(x)>P.maxAbsGrade))fitMntStatus='MNT-UNAVAILABLE';
      else if(Math.abs(personalGrade-terrainGrade)>P.maxDifferencePP||comparisons.some((g,i)=>Math.abs(g-passes[i].grade)>P.maxDifferencePP||analysisBand(g).band!==analysisBand(passes[i].grade).band)||analysisBand(personalGrade).band!==analysisBand(terrainGrade).band)fitMntStatus='FIT-MNT-DISAGREEMENT';
      else{
       const values=[...perDay,...passes.map(p=>p.grade),...comparisons,terrainGrade];
       const [lowest,highest]=extrema(values);
       if([-1,1,2.5,4.5,6.5,8.5,10.5].some(t=>lowest<=t&&highest>=t))fitMntStatus='BOUNDARY-UNCERTAIN';
       else fitMntStatus='DESCRIPTIVE-AGREEMENT';
      }
     }
     status=declaredBarometric?fitMntStatus:'FIT-PROVENANCE-UNKNOWN';
     if(status==='DESCRIPTIVE-AGREEMENT'){diagnosticAgreement=true;grade=personalGrade}
    }
   }
   statusCounts[status]=(statusCounts[status]??0)+1;
   const evaluated={edge:{from:row.from,to:row.to,wayId:row.wayId,lengthM:row.len},days:days.size,passes:passes.length,forwardPasses:passes.filter(p=>p.direction==='forward').length,reversePasses:passes.filter(p=>p.direction==='reverse').length,personalGrade,terrainGrade,grade,status,fitMntStatus,diagnosticAgreement,declaredBarometric,provenanceVerified:false,...flags()};rows.push(evaluated);
   internalRows.set(key,{...structuredClone(evaluated),commonLo:passes.reduce((x,p)=>Math.max(x,p.lo),0),commonHi:passes.reduce((x,p)=>Math.min(x,p.hi),1)});
  }
  on();
  const result={schema:'R34A-private-edge-study-v1',descriptor:[...descriptor],terrainManifestSha:terrain?.manifestSha??null,eligibleRideCount,acceptedPairM,withinMapPairM,matchedPairM,matchedShare:acceptedPairM?matchedPairM/acceptedPairM:null,matchedWithinMapShare:withinMapPairM?matchedPairM/withinMapPairM:null,acceptedPasses,acceptedPassM,observedEdges:rows.length,statusCounts,checks,rows,...flags()};
  evaluations.set(result,{version:eligibleRideCount,terrainManifestSha:terrain?.manifestSha??null,rows:internalRows});
  return result;
 }
 function corroborateProfile(profile,{evaluation,explicit=false,maxSamples=PERSONAL_ROUTE_STUDY.maxSamples,signal:routeSignal}={}){
  const ev=evaluations.get(evaluation);ck(explicit===true&&ev&&ev.version===eligibleRideCount,'PERSONAL-EVALUATION-ABSENT-OU-PERIMEE');
  ck(profile?.terrainDigest===null||profile.terrainDigest===ev.terrainManifestSha,'PERSONAL-MNT-DIFFERENT');
  ck(Number.isSafeInteger(maxSamples)&&maxSamples>0&&maxSamples<=PERSONAL_ROUTE_STUDY.maxSamples,'PERSONAL-PROFILE-BUDGET');
  const on=()=>ck(!signal?.aborted&&!routeSignal?.aborted,'INTERRUPTED');
  const geometry=readPreviewGeometry(profile,{explicit:true}),pts=geometry.segments[0],xy=pts.map(p=>forward(p.lat,p.lon));
  const summaries=profile.blocks.map(b=>({startM:b.startM,endM:b.endM,band:b.band,metres:0,states:new Map()}));
  let total=0,samples=0;
  function classify(m,s){
   if(m.status!=='UNIQUE-SOURCE-CHAIN'||!m.segmentObservation)return 'GRAPH-UNCERTAIN';
   const o=m.segmentObservation,row=byKey.get(o.segmentKey);
   if(!row||row.ambiguous||!row[o.direction]||o.candidateType!=='TAG-CANDIDATE')return 'GRAPH-UNCERTAIN';
   const e=ev.rows.get(o.segmentKey);
   if(!e)return 'NO-PERSONAL-PASSAGE';
   // An averaged near-full edge is not a measurement of every short ramp.
   // Require the subinterval to be inside ALL accepted passage fractions.
   if(o.from<e.commonLo-PERSONAL_ROUTE_STUDY.minFractionTolerance||o.to>e.commonHi+PERSONAL_ROUTE_STUDY.minFractionTolerance)return 'OUTSIDE-COMMON-FIT-SUPPORT';
   if(e.status==='INCONSISTENT-FIT')return 'HISTORICAL-INCONSISTENCY';
   if(e.fitMntStatus==='FIT-MNT-DISAGREEMENT')return 'SOURCES-DISAGREE';
   if(e.fitMntStatus==='BOUNDARY-UNCERTAIN')return 'CLASS-BOUNDARY-UNCERTAIN';
   if(e.fitMntStatus!=='DESCRIPTIVE-AGREEMENT')return e.fitMntStatus==='MNT-UNAVAILABLE'?'NO-MNT-CORROBORATION':'INSUFFICIENT-HISTORY';
   if(s.band===null)return 'PROFILE-UNKNOWN';
   const dir=o.direction==='forward'?1:-1;
   if(analysisBand(dir*e.personalGrade).band!==s.band||analysisBand(dir*e.terrainGrade).band!==s.band)return 'LOCAL-BAND-DIFFERENCE';
   // These remain explicitly descriptive, even with declared barometry.
   return e.diagnosticAgreement?'DECLARED-SOURCES-AGREE':'AGREEMENT-PROVENANCE-UNKNOWN';
  }
  for(let i=1;i<xy.length;i++){
   on();const a=xy[i-1],b=xy[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.001)continue;
   const inMap=covered(pts[i-1],pts[i]);
   let offset=0;
   while(offset<d-1e-7){
    on();ck(++samples<=maxSamples,'PERSONAL-PROFILE-BUDGET');
    const start=total+offset,at=Math.min(summaries.length-1,Math.floor((start+1e-8)/PREVIEW_STUDY.blockM)),s=summaries[at];
    ck(s&&start>=s.startM-.001&&start<s.endM+1e-6,'PROFILE-AXIS');
    const len=Math.min(d-offset,PERSONAL_ROUTE_STUDY.stepM,s.endM-start);
    if(len<=1e-8){offset+=Math.min(d-offset,1e-7);continue}
    const xyAt=f=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
    const sample={a:xyAt(offset/d),b:xyAt((offset+len)/d)};
    const status=!inMap?'GRAPH-COVERAGE-UNAVAILABLE':d>PREVIEW_STUDY.maxEdgeM?'PROFILE-GAP':classify(matchHistoricalSample(index,sample),s);
    s.metres+=len;s.states.set(status,(s.states.get(status)??0)+len);offset+=len;
   }total+=d;
  }
  ck(Math.abs(total-profile.distanceM)<.01,'PROFILE-AXIS');
  const lengths={},blocks=summaries.map(s=>{
   ck(Math.abs(s.metres-(s.endM-s.startM))<.01,'PROFILE-BLOCK-COVERAGE');
   const statuses=[...s.states.keys()];for(const [k,v] of s.states)lengths[k]=(lengths[k]??0)+v;
   const conflict=statuses.some(x=>refusalStates.has(x)),known=s.band!==null,allAgree=statuses.length>0&&statuses.every(x=>['DECLARED-SOURCES-AGREE','AGREEMENT-PROVENANCE-UNKNOWN'].includes(x));
   return Object.freeze({startM:s.startM,endM:s.endM,band:conflict?null:s.band,originalBand:s.band,status:conflict?'CONFLICT-REVIEW':!known?'PROFILE-UNKNOWN':allAgree?'CORROBORATED-DESCRIPTIVE':'UNCORROBORATED-DESCRIPTIVE',reasons:Object.freeze(statuses),...flags()})
  });
  const result=Object.freeze({schema:'R34J-personal-profile-mask-v1',routeId:profile.routeId,revision:profile.revision,identity:profile.identity,terrainManifestSha:ev.terrainManifestSha,blocks:Object.freeze(blocks),sampleCount:samples,routeDistanceM:total,metresByReason:Object.freeze(lengths),...flags()});
  masks.set(result,{profile,blocks,version:ev.version,current:()=>eligibleRideCount});return result;
 }
 return Object.freeze({addRide,evaluate,corroborateProfile});
}

export function previewWithPersonalEvidence(profile,position,mask,options={}){
 const x=masks.get(mask);ck(x&&x.profile===profile&&x.version===x.current(),'PERSONAL-MASK-PERIMEE-OU-TRACE-DIFFERENTE');
 const r=previewForPosition(profile,position,options);
 if(r.currentBand===null)return {...r,personalEvidenceApplied:true,...flags()};
 const i=Math.floor(position.lowerM/PREVIEW_STUDY.blockM),j=Math.floor(position.upperM/PREVIEW_STUDY.blockM),current=x.blocks.slice(i,j+1);
 if(current.some(b=>b.status==='CONFLICT-REVIEW'))return {...r,status:'PERSONAL-CURRENT-CONFLICT',currentBand:null,upcomingBand:null,transitionM:null,distanceRangeM:null,personalEvidenceApplied:true,...flags()};
 if(r.upcomingBand!==null){
  const ahead=x.blocks.slice(j,Math.floor(r.transitionM/PREVIEW_STUDY.blockM)+1);
  if(ahead.some(b=>b.status==='CONFLICT-REVIEW'))return {...r,status:'PERSONAL-UPCOMING-CONFLICT',upcomingBand:null,transitionM:null,distanceRangeM:null,personalEvidenceApplied:true,...flags()};
 }
 return {...r,personalEvidenceApplied:true,...flags()};
}

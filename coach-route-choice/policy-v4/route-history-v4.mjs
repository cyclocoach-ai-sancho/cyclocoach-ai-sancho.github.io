// R29T — local recorded overlap and presentation for qualified route candidates.
import {projectSourceWay,buildHistoryIndex,prepareTimedPair,matchHistoricalSample} from '../../coach-route-road-review/historical-practicability-v1.mjs';
import {coversBox} from '../../coach-route-forecast/long-distance/zone-windows-v1.mjs';
import {rebuildV4FromPacks} from './pack-v4.mjs';
import {splitSelectedAxisV4} from './projected-departure-v4.mjs';
import {footprintFromValidatedEdgesV4} from './route-footprint-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,key=e=>e.from+':'+e.to+':'+e.wayId,physical=(a,b,w)=>Math.min(a,b)+':'+Math.max(a,b)+':'+w;
const guard=()=>({noveltyProven:false,roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,gpsAssociationProven:false,actualDepartureKnown:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false});
function merge(intervals){
 const sorted=intervals.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),out=[];
 for(const a of sorted){const last=out.at(-1);if(last&&a[0]<=last[1])last[1]=Math.max(last[1],a[1]);else out.push([...a])}return out
}
function intersection(intervals,lo,hi){let n=0;for(const [a,b] of intervals??[])n+=Math.max(0,Math.min(hi,b)-Math.max(lo,a));return n}
export async function prepareRouteHistoryV4(raws,{maxIndexEntries=2500000,signal}={}){
 ck(int(maxIndexEntries),'INDEX-BUDGET');if(signal?.aborted)throw Error('INTERRUPTED');
 const {graph,source,descriptor}=await rebuildV4FromPacks(raws,{includeSource:true});
 const sourceByPhysical=new Map(),sourceByObservation=new Map(),physicalAllowed=new Set(graph.edges.map(e=>physical(e.from,e.to,e.wayId))),records=[];
 for(const w of source.ways)for(let i=1;i<w.nodes.length;i++){
  if(signal?.aborted)throw Error('INTERRUPTED');const a=w.nodes[i-1],b=w.nodes[i],p=graph.nodes.get(a),q=graph.nodes.get(b);
  // Reuse the full-source historical matcher, including explicitly refused roads.
  const rec=[...projectSourceWay({properties:{osm_id:w.id,all_tags:w.tags},geometry:{type:'LineString',coordinates:[[p.lon,p.lat],[q.lon,q.lat]]}},source.dataset)][0];
  if(!rec)continue;records.push(rec);
  const k=physical(a,b,w.id);if(sourceByPhysical.has(k)){sourceByPhysical.get(k).ambiguous=true;continue}
  const row={...rec,aId:a,bId:b,physical:k,ambiguous:false,admitted:physicalAllowed.has(k),geodesicM:metres(p,q)};sourceByPhysical.set(k,row);
  if(sourceByObservation.has(rec.key)){row.ambiguous=true;sourceByObservation.get(rec.key).ambiguous=true}else sourceByObservation.set(rec.key,row)
 }
 const index=buildHistoryIndex(records,{maxEntries:maxIndexEntries}),rides=new Map(),all=new Map();
 let totalSamples=0,exactSamples=0,retainedSamples=0,sampledM=0,withinM=0,exactM=0,retainedM=0;
 const summary=()=>({schema:'R29T-recorded-overlap-v4-v1',dataset:descriptor[0],snapshot:descriptor[1],sourceSegments:index.segments,rides:rides.size,totalSamples,exactSamples,retainedSamples,sampledKm:sampledM/1000,withinMapKm:withinM/1000,exactSampleKm:exactM/1000,retainedSampleKm:retainedM/1000,historyCompleteProven:false,...guard()});
 function covered(lat,lon){
  const center=source.boxes.some(([s,w,n,e])=>lat>=s&&lat<=n&&lon>=w&&lon<=e);if(!center)return false;
  const d=10/110000,q=10/(110000*Math.cos((Math.abs(lat)+d)*Math.PI/180)),box=[lat-d,lon-q,lat+d,lon+q];
  return source.boxes.some(b=>box[0]>=b[0]&&box[1]>=b[1]&&box[2]<=b[2]&&box[3]<=b[3])||coversBox(box,source.boxes)
 }
 function addRide({id,activityKind,segments},{maxSamples=250000,signal}={}){
  ck(typeof id==='string'&&id.length>0&&id.length<=200&&Array.isArray(segments)&&segments.every(Array.isArray)&&int(maxSamples),'RIDE');
  const result=(reason,extra={})=>({reason,...extra,...guard()});
  if(activityKind!=='road')return result('NOT-ROAD');
  if(rides.has(id))return result('DUPLICATE');
  const intervals=new Map();let samples=0,exact=0,retained=0,dist=0,within=0,em=0,rm=0;
  for(const seg of segments)for(let i=1;i<seg.length;i++){
   if(signal?.aborted)return result('INTERRUPTED');const a=seg[i-1],b=seg[i],p=prepareTimedPair(a,b);
   if(p.status!=='SAMPLED')continue;dist+=p.lengthM;
   for(const [j,s] of p.samples.entries()){
    if(signal?.aborted)return result('INTERRUPTED');if(++samples>maxSamples)return result('HISTORY-SAMPLE-LIMIT');
    const f=(j+.5)/p.samples.length,d=p.lengthM/p.samples.length;if(!covered(a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f))continue;within+=d;
    const r=matchHistoricalSample(index,s),o=r.segmentObservation;if(r.status!=='UNIQUE-SOURCE-CHAIN'||!o)continue;
    const row=sourceByObservation.get(o.segmentKey);if(!row||row.ambiguous||!Number.isFinite(o.from)||!Number.isFinite(o.to)||o.from<0||o.to>1||o.to<=o.from)continue;
    exact++;em+=d;if(!row.admitted)continue;retained++;rm+=d;
    const list=intervals.get(row.physical)??[];list.push([o.from,o.to]);intervals.set(row.physical,list)
   }
  }
  // Atomic per ride; a cancelled or bounded scan is not registered as history.
  if(signal?.aborted)return result('INTERRUPTED');
  for(const [k,v] of intervals){const merged=merge(v);intervals.set(k,merged);all.set(k,merge([...(all.get(k)??[]),...merged]))}
  rides.set(id,intervals);totalSamples+=samples;exactSamples+=exact;retainedSamples+=retained;sampledM+=dist;withinM+=within;exactM+=em;retainedM+=rm;
  return result('RECORDED',{samples,exactSamples:exact,retainedSamples:retained})
 }
 function evaluateRoute(route,{projection=null,rideId=null}={}){
  ck(route&&Array.isArray(route.edges)&&route.edges.length>=3&&Number.isFinite(route.distanceKm)&&route.distanceKm>0&&route.activationAuthorized===false,'ROUTE');
  let active=graph,split=null;
  if(projection!==null){split=splitSelectedAxisV4(graph,projection);ck(projection.virtual===split.projection.virtual&&projection.virtualNodeId===split.projection.virtualNodeId&&metres(projection.position,split.projection.position)<.001,'PROJECTION-BINDING');active=split.graph;ck(route.edges[0].from===split.departureNode,'PROJECTION-DEPARTURE')}
  const edgeIndex=new Map(active.edges.map(e=>[key(e),e])),es=route.edges.map(e=>edgeIndex.get(key(e)));ck(es.every(Boolean)&&es[0].from===es.at(-1).to,'CLOSED-ROUTE');
  const n=route.accessEdgeCountEachWay??0;ck(Number.isSafeInteger(n)&&n>=0&&es.length-2*n>=3,'ACCESS');const cycle=es.slice(n,es.length-n);ck(cycle[0].from===cycle.at(-1).to&&new Set(cycle.map(e=>e.from)).size===cycle.length,'SIMPLE-CYCLE');
  const stem=new Set(),cycleNodes=new Set(cycle.map(e=>e.from));for(let i=0;i<n;i++){const a=es[i],b=es.at(-1-i);ck(a.from===b.to&&a.to===b.from&&a.wayId===b.wayId&&!stem.has(a.from)&&!cycleNodes.has(a.from),'ACCESS-MIRROR');stem.add(a.from)}
  ck(active.transition(cycle.at(-1),cycle[0]),'CYCLE-CLOSURE');
  let distanceM=0,mainM=0,localM=0,unknownSurfaceM=0,knownM=0;
  const perRide=new Map(),positions=[],nVirtual=split?.projection.virtual?split.departureNode:null;
  for(let i=0;i<es.length;i++){
   const e=es[i],a=active.nodes.get(e.from),b=active.nodes.get(e.to),d=metres(a,b);ck(d>0&&Number.isFinite(d)&&(!i||es[i-1].from!==e.to&&active.transition(es[i-1],e)),'TRANSITION');
   if(!i)positions.push({lat:a.lat,lon:a.lon,distanceM:0,elevation:null});
   distanceM+=d;positions.push({lat:b.lat,lon:b.lon,distanceM,elevation:null});
   if(e.preference==='MAIN-ROAD')mainM+=d;if(['LOCAL-ROAD','CYCLEWAY'].includes(e.preference))localM+=d;if(e.qualification==='ordinary-road-surface-unreported')unknownSurfaceM+=d;
   let k=physical(e.from,e.to,e.wayId),lo=0,hi=1;
   if(e.from===nVirtual||e.to===nVirtual){
    const pr=split.projection,real=e.from===nVirtual?e.to:e.from;ck(e.wayId===pr.wayId&&(real===pr.from||real===pr.to),'SPLIT-EDGE');
    k=physical(pr.from,pr.to,pr.wayId);const row=sourceByPhysical.get(k);
    if(!row||row.ambiguous)continue;const t=row.aId===pr.from?pr.fraction:1-pr.fraction;
    if(real===row.aId)hi=t;else lo=t
   }
   const row=sourceByPhysical.get(k);if(!row||row.ambiguous||!row.admitted||hi<=lo)continue;
   const scale=d/(hi-lo);knownM+=scale*intersection(all.get(k),lo,hi);
   for(const [rideId,segments] of rides){const overlap=scale*intersection(segments.get(k),lo,hi);if(overlap>0)perRide.set(rideId,(perRide.get(rideId)??0)+overlap)}
  }
  ck(Math.abs(distanceM/1000-route.distanceKm)<1e-6,'DISTANCE');
  const maxRideM=[...perRide.values()].reduce((a,b)=>Math.max(a,b),0),hasEvidence=retainedSamples>0;
  ck(knownM<=distanceM+1e-5&&maxRideM<=knownM+1e-5,'OVERLAP');
  return {footprint:footprintFromValidatedEdgesV4(graph,descriptor,es,split),specificRideKnown:rideId!==null&&rides.has(rideId),specificRideOverlapKm:rideId!==null&&rides.has(rideId)?(perRide.get(rideId)??0)/1000:null,distanceKm:distanceM/1000,elevationGain:null,mainRoadKm:mainM/1000,preferredLocalKm:localM/1000,surfaceUnreportedKm:unknownSurfaceM/1000,positions,recordedOverlapKm:knownM/1000,noIdentifiedPassageKm:Math.max(0,distanceM-knownM)/1000,largestSingleRideOverlapKm:maxRideM/1000,recordedOverlapShare:knownM/distanceM,largestSingleRideOverlapShare:maxRideM/distanceM,ridesCompared:rides.size,ridesWithOverlap:perRide.size,historyStatus:!hasEvidence?'NO-QUALIFIED-HISTORY':knownM>0?'OBSERVED-OVERLAP':'NO-EXACT-OVERLAP-IDENTIFIED',...guard()}
 }
 function compareCandidates(candidates,{targetKm}={}){
  ck(Array.isArray(candidates)&&Number.isFinite(targetKm)&&targetKm>0,'CANDIDATES');
  const evaluated=candidates.map((c,i)=>({originalIndex:i,...evaluateRoute(c.route,{projection:c.projection??null})}));
  const order=retainedSamples>0?evaluated.slice().sort((a,b)=>a.largestSingleRideOverlapShare-b.largestSingleRideOverlapShare||a.recordedOverlapShare-b.recordedOverlapShare||Math.abs(a.distanceKm-targetKm)-Math.abs(b.distanceKm-targetKm)||a.originalIndex-b.originalIndex).map(c=>c.originalIndex):evaluated.map(c=>c.originalIndex);
  return {candidates:evaluated,leastRecordedOverlapOrder:order,historyRankingAvailable:retainedSamples>0,automaticSelection:false,...guard()}
 }
 return {summary,addRide,evaluateRoute,compareCandidates}
}

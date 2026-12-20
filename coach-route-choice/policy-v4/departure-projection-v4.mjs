// R29Q: local departure projection from verified source and admitted graph. No GPS snap or live navigation.
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {coversBox} from '../../coach-route-forecast/long-distance/zone-windows-v1.mjs';
import {rebuildV4FromPacks} from './pack-v4.mjs';
import {generateDepartureLoopsV4} from './departure-loops-v4.mjs';
import {splitSelectedAxisV4} from './projected-departure-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,finite=Number.isFinite,point=p=>p&&finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const id=(a,b,w)=>a+':'+b+':'+w,physical=(a,b,w)=>id(Math.min(a,b),Math.max(a,b),w);
const guard=()=>({gpsAssociationProven:false,actualDepartureKnown:false,offNetworkAccessProven:false,networkCompletenessProven:false,roadIdentityProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false});
const CELL=64,MAX_RADIUS=50,MAX_ACCURACY=25,MAX_AGE=10000;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function project(p,e){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.lengthM*e.lengthM)));return {t,gapM:Math.hypot(p[0]-e.a[0]-t*dx,p[1]-e.a[1]-t*dy)}}
export async function prepareDepartureProjectionV4(raws,{maxIndexEntries=2000000,signal}={}){
 ck(int(maxIndexEntries),'INDEX-BUDGET');if(signal?.aborted)throw Error('INTERRUPTED');
 const {graph,source,descriptor,packCount}=await rebuildV4FromPacks(raws,{includeSource:true});
 const grid=new Map(),segments=new Map(),known=new Set(graph.edges.map(e=>id(e.from,e.to,e.wayId))),xy=new Map();
 let entries=0,ambiguous=0;
 for(const n of source.nodes){if(signal?.aborted)throw Error('INTERRUPTED');xy.set(n.id,forward(n.lat,n.lon))}
 for(const w of source.ways)for(let i=1;i<w.nodes.length;i++){
  if(signal?.aborted)throw Error('INTERRUPTED');const aId=w.nodes[i-1],bId=w.nodes[i],a=xy.get(aId),b=xy.get(bId),lengthM=dist(a,b);if(!(lengthM>0))continue;
  const k=physical(aId,bId,w.id);
  if(segments.has(k)){const e=segments.get(k);if(!e.ambiguous){e.ambiguous=true;ambiguous++}continue}
  const e={key:k,wayId:w.id,aId,bId,a,b,lengthM,forward:known.has(id(aId,bId,w.id)),reverse:known.has(id(bId,aId,w.id)),ambiguous:false};
  segments.set(k,e);
  const x0=Math.floor(Math.min(a[0],b[0])/CELL),x1=Math.floor(Math.max(a[0],b[0])/CELL),y0=Math.floor(Math.min(a[1],b[1])/CELL),y1=Math.floor(Math.max(a[1],b[1])/CELL);
  ck(entries+(x1-x0+1)*(y1-y0+1)<=maxIndexEntries,'INDEX-BUDGET');
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const key=x+','+y,list=grid.get(key)??[];list.push(e);grid.set(key,list);entries++}
 }
 const summary=Object.freeze({schema:'R29Q-departure-projection-v4-v1',dataset:descriptor[0],snapshot:descriptor[1],packCount,sourceSegments:segments.size,indexEntries:entries,ambiguousSegments:ambiguous,directedEdges:known.size,...guard()});
 const result=(reason,extra={})=>({reason,suggestions:[],...extra,...guard()});
 function studyPosition(position,{radiusM=12,signal}={}){
  ck(point(position)&&finite(radiusM)&&radiusM>0&&radiusM<=MAX_RADIUS,'POSITION');if(signal?.aborted)return result('INTERRUPTED');
  let p;try{p=forward(position.lat,position.lon)}catch{return result('UNSUPPORTED-PROJECTION')}
  // Conservative envelope around the metric radius, allowing for projection scale.
  const pad=radiusM+2,latPad=pad/110000,lonPad=pad/(110000*Math.cos((Math.abs(position.lat)+latPad)*Math.PI/180));
  if(!coversBox([position.lat-latPad,position.lon-lonPad,position.lat+latPad,position.lon+lonPad],source.boxes))return result('MAP-NOT-COVERED');
  const found=new Map(),hits=[];
  for(let x=Math.floor((p[0]-radiusM)/CELL);x<=Math.floor((p[0]+radiusM)/CELL);x++)for(let y=Math.floor((p[1]-radiusM)/CELL);y<=Math.floor((p[1]+radiusM)/CELL);y++)for(const e of grid.get(x+','+y)??[]){
   if(signal?.aborted)return result('INTERRUPTED');if(found.has(e.key))continue;found.set(e.key,e);
   const fit=project(p,e);if(fit.gapM<=radiusM)hits.push({e,...fit})
  }
  hits.sort((a,b)=>a.gapM-b.gapM||a.e.key.localeCompare(b.e.key));
  const usable=hits.filter(h=>!h.e.ambiguous&&(h.e.forward||h.e.reverse)),metrics={nearbySegments:hits.length,admittedSegments:usable.length,excludedOrAmbiguousSegments:hits.length-usable.length,radiusM};
  if(!hits.length)return result('NO-AXIS',metrics);
  if(!usable.length)return result('NO-ADMITTED-AXIS',metrics);
  if(usable.length!==hits.length)return result('AMBIGUOUS-AXES',metrics);
  if(hits.length===1){
   const {e,t,gapM}=hits[0],suggestions=[{nodeId:e.aId,alongAxisM:t*e.lengthM,offsetFromPositionM:dist(p,e.a)},{nodeId:e.bId,alongAxisM:(1-t)*e.lengthM,offsetFromPositionM:dist(p,e.b)}].sort((a,b)=>a.alongAxisM-b.alongAxisM||a.nodeId-b.nodeId);
   return result('UNIQUE-ADMITTED-AXIS',{...metrics,axis:{wayId:e.wayId,from:e.aId,to:e.bId,fraction:t,offsetM:gapM,forward:e.forward,reverse:e.reverse},suggestions})
  }
  // Several segments at a common exact node make one junction hypothesis, not a snap.
  const first=hits[0].e,common=[first.aId,first.bId].filter(n=>hits.every(h=>h.e.aId===n||h.e.bId===n)&&dist(p,xy.get(n))<=radiusM);
  if(common.length===1)return result('SHARED-NODE-HYPOTHESIS',{...metrics,suggestions:[{nodeId:common[0],alongAxisM:null,offsetFromPositionM:dist(p,xy.get(common[0]))}]});
  return result('AMBIGUOUS-AXES',metrics)
 }
 function inspectFix(fix,{nowMs,signal}={}){
  ck(point(fix)&&finite(nowMs),'FIX');if(signal?.aborted)return result('INTERRUPTED');
  if(!finite(fix.timestampMs)||fix.timestampMs>nowMs||nowMs-fix.timestampMs>MAX_AGE)return result('STALE-OR-INVALID-FIX');
  if(!finite(fix.accuracyM)||fix.accuracyM<=0)return result('ACCURACY-UNKNOWN');
  if(fix.accuracyM>MAX_ACCURACY)return result('FIX-TOO-IMPRECISE');
  return studyPosition(fix,{radiusM:Math.min(MAX_RADIUS,Math.max(8,fix.accuracyM+3)),signal})
 }
 // Require a freshly recomputed hint plus an explicitly selected graph node. Never
 // connect the position to it off-network, or claim the rider is already there.
 function loopsFromSelectedHint(fix,{nowMs,nodeId,routeOptions={},signal}={}){
  ck(int(nodeId),'SELECTED-NODE');const hint=inspectFix(fix,{nowMs,signal}),selected=hint.suggestions.find(s=>s.nodeId===nodeId);
  if(!selected)return result('SELECTION-NOT-IN-CURRENT-HINTS',{hintReason:hint.reason,candidates:[]});
  const route=generateDepartureLoopsV4(graph,{...routeOptions,departureNode:nodeId,signal});
  return {reason:route.reason,hintReason:hint.reason,selected,route,...guard()}
 }
 // Selection of the exact current axis hypothesis (including fractional position).
 // The route is anchored on the projected ROAD point, not connected to the fix.
 function loopsFromProjectedAxis(fix,{nowMs,selectedAxis,routeOptions={},signal}={}){
  const hint=inspectFix(fix,{nowMs,signal}),axis=hint.axis;
  if(hint.reason!=='UNIQUE-ADMITTED-AXIS'||!selectedAxis||!axis||!['from','to','wayId','fraction','forward','reverse'].every(k=>axis[k]===selectedAxis[k]))return result('SELECTION-NOT-IN-CURRENT-HINTS',{hintReason:hint.reason,candidates:[]});
  if(signal?.aborted)return result('INTERRUPTED',{candidates:[]});
  const prepared=splitSelectedAxisV4(graph,axis,{signal});
  const route=generateDepartureLoopsV4(prepared.graph,{...routeOptions,departureNode:prepared.departureNode,signal});
  return {reason:route.reason,hintReason:hint.reason,projection:{...prepared.projection,offsetFromPositionM:metres(fix,prepared.projection.position)},departureNode:prepared.departureNode,route,...guard()}
 }
 return {summary,studyPosition,inspectFix,loopsFromSelectedHint,loopsFromProjectedAxis}
}

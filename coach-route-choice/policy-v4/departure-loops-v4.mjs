// R29P: non-active preparation from a known graph node, optionally by an unavoidable access stem.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0;
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const key=e=>e.from+':'+e.to+':'+e.wayId,pair=(a,b)=>a<b?a+':'+b:b+':'+a,copy=e=>({from:e.from,to:e.to,wayId:e.wayId});
const guard=()=>({gpsAssociationProven:false,actualDepartureKnown:false,offNetworkAccessProven:false,networkCompletenessProven:false,surfaceProvenByClass:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false});
function checkGraph(g){
 ck(g?.profile==='road-exclusion-v4'&&g.summary?.schema==='R29M-source-candidate-v4-v1'&&g.routingAuthorized===false&&g.navigationAuthorized===false&&g.activationAuthorized===false&&g.routeGuidanceActive===false&&g.nodes instanceof Map&&Array.isArray(g.edges)&&typeof g.transition==='function','GRAPH')
}
// Nearby nodes are hints, not a snap, a map match, an accessible link, or a route.
export function departureNodeHintsV4(graph,{position,radiusM=100,limit=8,signal}={}){
 checkGraph(graph);ck(point(position)&&Number.isFinite(radiusM)&&radiusM>0&&int(limit)&&limit<=50,'POSITION');
 const connected=new Set();for(const e of graph.edges){if(signal?.aborted)return {reason:'INTERRUPTED',nodes:[],...guard()};connected.add(e.from);connected.add(e.to)}
 const nodes=[];for(const id of connected){if(signal?.aborted)return {reason:'INTERRUPTED',nodes:[],...guard()};const d=metres(position,graph.nodes.get(id));if(d<=radiusM)nodes.push({nodeId:id,distanceM:d})}
 nodes.sort((a,b)=>a.distanceM-b.distanceM||a.nodeId-b.nodeId);
 return {reason:nodes.length?'UNCONFIRMED-HINTS':'NO-NODE-IN-SEARCH-RADIUS',nodes:nodes.slice(0,limit),nearbyCount:nodes.length,...guard()}
}
export function generateDepartureLoopsV4(graph,{departureNode,minKm=10,maxKm=100,targetKm=(minKm+maxKm)/2,maxWork=12000000,maxAccessWork=500000,limit=3,maxOverlap=.7,rootWaypoints=true,signal}={}){
 checkGraph(graph);ck(int(departureNode)&&graph.nodes.has(departureNode)&&Number.isFinite(minKm)&&minKm>0&&Number.isFinite(maxKm)&&maxKm>=minKm&&Number.isFinite(targetKm)&&targetKm>=minKm&&targetKm<=maxKm&&int(maxWork)&&int(maxAccessWork)&&typeof rootWaypoints==='boolean'&&int(limit)&&limit<=20&&Number.isFinite(maxOverlap)&&maxOverlap>=0&&maxOverlap<=1,'PARAMETERS');
 let accessWork=0,stopped=null;
 const tick=()=>{if(signal?.aborted){stopped='INTERRUPTED';return false}if(accessWork>=maxAccessWork){stopped='ACCESS-WORK-LIMIT';return false}accessWork++;return true};
 const result=(reason,extra={})=>({schema:'R29P-departure-loops-v4-v1',reason,accessWork,candidates:[],...extra,...guard()});
 const links=new Map(),edges=new Map(),adj=new Map(),ambiguousNodes=new Set();
 for(const e of graph.edges){
  if(!tick())return result(stopped);ck([e.from,e.to,e.wayId].every(int)&&e.from!==e.to&&point(graph.nodes.get(e.from))&&point(graph.nodes.get(e.to)),'EDGE');
  const k=pair(e.from,e.to),l=links.get(k)??{a:e.from,b:e.to,way:e.wayId,dirs:new Map(),ambiguous:false};
  if(l.way!==e.wayId||l.dirs.has(e.from))l.ambiguous=true;l.dirs.set(e.from,e);links.set(k,l);edges.set(key(e),e)
 }
 const put=(a,b)=>{const s=adj.get(a)??new Set();s.add(b);adj.set(a,s)};
 for(const l of links.values()){
  if(!tick())return result(stopped);if(l.ambiguous){ambiguousNodes.add(l.a);ambiguousNodes.add(l.b);continue}put(l.a,l.b);put(l.b,l.a)
 }
 if(!adj.has(departureNode))return result('NO-UNAMBIGUOUS-DEPARTURE-EDGE');
 // Peel leaves in the admitted, unambiguous physical graph. A removed vertex's
 // remaining neighbour is the unique access towards its 2-core (if it exists).
 const parent=new Map(),q=[...adj.keys()].filter(a=>adj.get(a).size<2);
 for(let i=0;i<q.length;i++){
  if(!tick())return result(stopped);const a=q[i],ns=adj.get(a);if(!ns)continue;
  if(ns.size===1){const b=ns.values().next().value;parent.set(a,b);const s=adj.get(b);s.delete(a);if(s.size===1)q.push(b)}
  adj.delete(a)
 }
 let anchor=departureNode;const stem=[],back=[],stemNodes=new Set();let stemM=0;
 while(!adj.has(anchor)){
  if(!tick())return result(stopped);
  const next=parent.get(anchor);
  if(!next||stemNodes.has(anchor))return result('NO-CYCLIC-COMPONENT');
  if(ambiguousNodes.has(anchor)||ambiguousNodes.has(next))return result('AMBIGUOUS-ACCESS');
  const l=links.get(pair(anchor,next)),a=l?.dirs.get(anchor),b=l?.dirs.get(next);
  if(!a||!b)return result('NO-TWO-WAY-ACCESS');
  stemNodes.add(anchor);stem.push(a);back.push(b);stemM+=metres(graph.nodes.get(anchor),graph.nodes.get(next));anchor=next
 }
 back.reverse();
 const can=(a,b)=>a.to===b.from&&a.from!==b.to&&graph.transition(a,b);
 if(stem.some((e,i)=>i>0&&!can(stem[i-1],e))||back.some((e,i)=>i>0&&!can(back[i-1],e)))return result('ACCESS-TRANSITION-REFUSED');
 const accessKm=2*stemM/1000,lo=Math.max(minKm-accessKm,Number.EPSILON),hi=maxKm-accessKm;
 if(hi<lo)return result('ACCESS-EXCEEDS-REQUEST',{accessKm});
 const target=Math.min(hi,Math.max(lo,targetKm-accessKm));
 // Search more variants before access checks and rank by requested total distance.
 const loops=generateLoopsV4(graph,{root:anchor,minKm:lo,maxKm:hi,targetKm:target,maxWork,limit:20,maxOverlap:1,rootWaypoints,signal});
 if(loops.summary.interrupted||signal?.aborted)return result('INTERRUPTED');
 const candidates=[],physical=new Map();
 for(const l of loops.candidates){
  if(!tick())return result(stopped);const forward=l.edges.map(e=>edges.get(key(e)));ck(forward.every(Boolean),'LOOP-EDGE');
  const reverse=forward.slice().reverse().map(e=>edges.get(key({from:e.to,to:e.from,wayId:e.wayId})));
  for(const cycle of [forward,reverse]){
   if(cycle.some(e=>!e)||cycle[0].from!==anchor||cycle.at(-1).to!==anchor||cycle.some(e=>stemNodes.has(e.from)||stemNodes.has(e.to)))continue;
   if(cycle.some((e,i)=>!can(e,cycle[(i+1)%cycle.length])))continue;
   const route=[...stem,...cycle,...back];let totalM=0,mainM=0,localM=0,unknownM=0,ok=true;
   for(let i=0;i<route.length;i++){if(!tick())return result(stopped);const e=route[i];if(i>0&&!can(route[i-1],e)){ok=false;break}const d=metres(graph.nodes.get(e.from),graph.nodes.get(e.to));totalM+=d;if(e.preference==='MAIN-ROAD')mainM+=d;if(['LOCAL-ROAD','CYCLEWAY'].includes(e.preference))localM+=d;if(e.qualification==='ordinary-road-surface-unreported')unknownM+=d}
   if(!ok||route[0].from!==departureNode||route.at(-1).to!==departureNode||totalM/1000<minKm-1e-9||totalM/1000>maxKm+1e-9)continue;
   const p=new Map(cycle.map(e=>[pair(e.from,e.to),metres(graph.nodes.get(e.from),graph.nodes.get(e.to))]));
   // Diversity concerns the loop proper, not the unavoidable shared access.
   if(candidates.some(c=>{const other=physical.get(c);let shared=0;for(const [k,d] of p)if(other.has(k))shared+=d;return shared/(1000*Math.min(c.loopKm,l.distanceKm))>maxOverlap+1e-12}))break;
   const item={edges:route.map(copy),distanceKm:totalM/1000,mainRoadKm:mainM/1000,preferredLocalKm:localM/1000,surfaceUnreportedKm:unknownM/1000,loopKm:l.distanceKm,accessKm,accessEdgeCountEachWay:stem.length,accessIsUnavoidableInCandidateGraph:stem.length>0,departureNode,anchorNode:anchor,elevationGain:null,...guard()};
   candidates.push(item);physical.set(item,p);break
  }
  if(candidates.length>=limit)break
 }
 return result(candidates.length?'CANDIDATES':loops.summary.limited?'LOOP-SEARCH-LIMIT':'NO-QUALIFIED-LOOP',{candidates,accessKm,loopSearchLimited:loops.summary.limited,waypointSearch:loops.summary.waypointSearch,exhaustive:false})
}

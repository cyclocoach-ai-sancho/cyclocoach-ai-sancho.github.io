// R32Q derivative of R32P: read a pinned V4 map set; bind the exact selected trace to a
// directed edge sequence. No GPS snap, fabricated road relation or directions.
import {rebuildInstalledSetV4} from '../../../coach-route-choice/policy-v4/map-set-v4.mjs';
import {canonicalV4,digestText} from '../../../coach-route-choice/policy-v4/pack-v4.mjs';
import {splitSelectedAxisV4} from '../../../coach-route-choice/policy-v4/projected-departure-v4.mjs';
import {metres} from '../../../coach-route-weather/legacy/gpx.mjs';
import {createBoundRejoinSearchV4} from './rejoin-search.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const int=x=>Number.isSafeInteger(x)&&x>0,validEdge=e=>[e?.from,e?.to,e?.wayId].every(int)&&e.from!==e.to;
const copy=e=>({from:e.from,to:e.to,wayId:e.wayId}),key=e=>e.from+':'+e.to+':'+e.wayId;
const flags=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,routeGuidanceActive:false,roadIdentityProven:false,gpsAssociationProven:false,networkCompletenessProven:false,sourceAuthenticityProven:false,sourceClosureProven:false,voiceAllowed:false,cadenceTarget:null});
const active=s=>ck(!s?.aborted,'INTERRUPTED');
const point=p=>finite(p?.lat)&&finite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const pk=p=>p.lat+':'+p.lon;
const maxPoints=100000;
function selectedTrace(item){
 ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&Array.isArray(item.segments[0])&&item.segments[0].length>=2&&item.segments[0].length<=maxPoints,'TRACE-REVIEW');
 const data=item.segments[0].map(p=>{ck(point(p)&&(p.ele==null||finite(p.ele)),'TRACE-POINT');return {lat:p.lat,lon:p.lon,ele:p.ele??null}});
 return {type:'trace',segments:[data]}
}
export async function selectedTraceDigestV4(item){return digestText(canonicalV4(selectedTrace(item)))}
function result(status,detail={}){return {status,...detail,...flags()}}
export async function bindSelectedRouteWithSearchV4({catalog,manifest,expectedManifestSha,expectedRevision,item,expectedTraceSha,source,selectedEdges=null,axis=null,explicit=false,maxLoadBytes,signal}={}){
 ck(explicit===true&&hex(expectedManifestSha)&&hex(expectedRevision)&&hex(expectedTraceSha),'CONSENT-OR-PINS');
 ck(['generated','imported'].includes(source),'SOURCE');
 ck(source==='generated'?Array.isArray(selectedEdges)&&selectedEdges.length>0&&selectedEdges.length<maxPoints:selectedEdges===null&&axis===null,'SOURCE-EDGES');
 active(signal);
 const trace=selectedTrace(item),points=trace.segments[0],edgesInput=selectedEdges?.map(e=>{ck(validEdge(e),'EDGE');return copy(e)})??null;
 const projection=axis?structuredClone(axis):null;
 ck(await selectedTraceDigestV4(trace)===expectedTraceSha,'TRACE-PIN');
 const map=await rebuildInstalledSetV4(catalog,manifest,{expectedManifestSha,maxLoadBytes,signal});active(signal);
 ck(map.revision===expectedRevision&&map.manifestSha===expectedManifestSha,'MAP-PIN');
 let graph=map.graph,projected=false,departureNode=null;
 if(projection){const split=splitSelectedAxisV4(graph,projection,{signal});graph=split.graph;projected=split.projection.virtual;departureNode=split.departureNode}
 const byKey=new Map(),byPair=new Map(),nodeIds=new Map();
 for(const n of graph.nodes.values()){
  active(signal);const k=pk(n),existing=nodeIds.get(k);nodeIds.set(k,existing===undefined?n.id:null);
 }
 for(const e of graph.edges){
  active(signal);ck(validEdge(e)&&!byKey.has(key(e)),'MAP-EDGE');byKey.set(key(e),e);const k=e.from+':'+e.to,a=byPair.get(k)??[];a.push(e);byPair.set(k,a)
 }
 const lookup=e=>validEdge(e)?byKey.get(key(e)):undefined,allowed=(a,b)=>a.to===b.from&&b.to!==a.from&&graph.transition(a,b);
 let original=[];
 const refusal=(status,ordinal=null)=>result(status,{mapVerified:true,traceVerified:true,matched:false,ordinal,edgeCount:0,transitionCount:0,projectionRebuilt:projected});
 if(source==='generated'){
  if(edgesInput.length!==points.length-1)return refusal('POINT-EDGE-COUNT');
  if(projection&&edgesInput[0].from!==departureNode)return refusal('DEPARTURE-NOT-BOUND');
  for(let i=0;i<edgesInput.length;i++){
   active(signal);const e=lookup(edgesInput[i]);if(!e)return refusal('EDGE-NOT-ADMITTED',i);
   if(pk(graph.nodes.get(e.from))!==pk(points[i])||pk(graph.nodes.get(e.to))!==pk(points[i+1]))return refusal('EDGE-TRACE-MISMATCH',i);
   original.push(e)
  }
 }else{
  // Exact-coordinate correspondence only, no attempt to invent a snapped
  // chain through parallel/overlapping/undersampled roads. Refuse duplicates.
  const ids=points.map(p=>nodeIds.get(pk(p)));
  for(let i=0;i<ids.length-1;i++){
   active(signal);if(!int(ids[i])||!int(ids[i+1]))return refusal('NODE-IDENTITY-UNCERTAIN',i);
   const options=byPair.get(ids[i]+':'+ids[i+1])??[];if(options.length!==1)return refusal(options.length?'EDGE-AMBIGUOUS':'EDGE-NOT-ADMITTED',i);original.push(options[0])
  }
 }
 for(let i=1;i<original.length;i++){active(signal);if(!allowed(original[i-1],original[i]))return refusal('TRANSITION-REFUSED',i)}
 const distanceM=original.reduce((d,e)=>d+metres(graph.nodes.get(e.from),graph.nodes.get(e.to)),0);
 const bindingId=await digestText(canonicalV4({schema:'R32P-v4-binding-v1',expectedManifestSha,expectedRevision,expectedTraceSha,source,edges:original.map(copy)}));active(signal);
 // Keep exact graph and source sequence in the private closure; the caller
 // receives no directions or proposed path. Membership = source candidate.
 function checkRejoin({selectedBindingId,incomingEdge,detourEdges=[],currentOrdinal,targetOrdinal,signal}={}){
  const no=status=>result(status,{candidateAccepted:false,transitionCount:0,distanceM:null});
  if(signal?.aborted)return no('INTERRUPTED');
  if(selectedBindingId!==bindingId)return no('BINDING-PIN-MISMATCH');
  if(!Number.isInteger(currentOrdinal)||!Number.isInteger(targetOrdinal)||currentOrdinal<0||targetOrdinal<currentOrdinal||targetOrdinal>=original.length)return no('ORDINAL-REVIEW');
  if(!Array.isArray(detourEdges)||detourEdges.length>=maxPoints)return no('DETOUR-BUDGET');
  let a=lookup(incomingEdge);if(!a)return no('INCOMING-EDGE-UNKNOWN');let d=0,n=0;
  for(const raw of detourEdges){if(signal?.aborted)return no('INTERRUPTED');const b=lookup(raw);if(!b||!allowed(a,b))return no('DETOUR-TRANSITION-REFUSED');d+=metres(graph.nodes.get(b.from),graph.nodes.get(b.to));n++;a=b}
  if(!allowed(a,original[targetOrdinal]))return no('REJOIN-TRANSITION-REFUSED');
  return result('V4-REJOIN-TRANSITIONS-CANDIDATE',{candidateAccepted:true,transitionCount:n+1,distanceM:d,originalReplaced:false,searchPerformed:false})
 }
 const searchRejoin=createBoundRejoinSearchV4({graph,original,bindingId,checkRejoin,signal});
 return result('V4-TRACE-BOUND-CANDIDATE',{mapVerified:true,traceVerified:true,matched:true,bindingId,edgeCount:original.length,transitionCount:original.length-1,distanceM,projectionRebuilt:projected,originalModified:false,checkRejoin,searchRejoin})
}

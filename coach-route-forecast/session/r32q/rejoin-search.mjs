// R32Q: bounded edge-state Dijkstra, exclusively in a reconstructed V4
// binding. The candidate chain remains private and is independently checked
// by the source binding before any scalar result is returned.
import {metres} from '../../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,integer=Number.isSafeInteger;
const validEdge=e=>[e?.from,e?.to,e?.wayId].every(n=>integer(n)&&n>0)&&e.from!==e.to;
const key=e=>e.from+':'+e.to+':'+e.wayId;
const copy=e=>({from:e.from,to:e.to,wayId:e.wayId});
const flags=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,routeGuidanceActive:false,roadIdentityProven:false,gpsAssociationProven:false,sourceAuthenticityProven:false,sourceClosureProven:false,networkCompletenessProven:false,voiceAllowed:false,cadenceTarget:null});
const result=(status,detail={})=>({status,candidateAccepted:false,candidateDistanceM:null,transitionCount:0,expanded:0,work:0,originalReplaced:false,searchPerformed:false,...detail,...flags()});
const limits=Object.freeze({maxExpanded:2000,maxWork:25000,maxDistanceM:5000});
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].cost<=v.cost)break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].cost<a[j].cost)j++;if(a[j].cost>=last.cost)break;a[i]=a[j];i=j}a[i]=last}return v}
}
export function createBoundRejoinSearchV4({graph,original,bindingId,checkRejoin,signal}={}){
 ck(graph?.profile==='road-exclusion-v4'&&graph.summary?.schema==='R29M-source-candidate-v4-v1'&&graph.routingAuthorized===false&&graph.navigationAuthorized===false&&graph.activationAuthorized===false&&graph.routeGuidanceActive===false&&graph.nodes instanceof Map&&Array.isArray(graph.edges)&&typeof graph.transition==='function','GRAPH');
 ck(typeof bindingId==='string'&&/^[a-f0-9]{64}$/.test(bindingId)&&Array.isArray(original)&&original.length>0&&typeof checkRejoin==='function','BINDING');
 const edges=new Map(),adj=new Map(),costs=new Map(),targets=new Map();
 for(const x of graph.edges){
  ck(!signal?.aborted,'INTERRUPTED');
  ck(validEdge(x),'EDGE');const k=key(x);ck(!edges.has(k),'DUPLICATE-EDGE');const e=Object.freeze(copy(x)),length=metres(graph.nodes.get(e.from),graph.nodes.get(e.to));ck(finite(length)&&length>0,'EDGE-LENGTH');
  edges.set(k,e);costs.set(k,length);const a=adj.get(e.from)??[];a.push(e);adj.set(e.from,a);
 }
 const route=original.map(x=>edges.get(key(x)));
 const can=(a,b)=>a.to===b.from&&b.to!==a.from&&graph.transition(a,b);
 ck(route.every((x,i)=>x&&(i===0||can(route[i-1],x))),'ORIGINAL');
 for(let i=0;i<route.length;i++){ck(!signal?.aborted,'INTERRUPTED');const a=targets.get(route[i].from)??[];a.push(i);targets.set(route[i].from,a)}
 function search({selectedBindingId,incomingEdge,currentOrdinal,maxExpanded=limits.maxExpanded,maxWork=limits.maxWork,maxDistanceM=limits.maxDistanceM,signal}={}){
  if(signal?.aborted)return result('INTERRUPTED');
  if(selectedBindingId!==bindingId)return result('BINDING-PIN-MISMATCH');
  if(!integer(currentOrdinal)||currentOrdinal<0||currentOrdinal>=route.length)return result('ORDINAL-REVIEW');
  ck(integer(maxExpanded)&&maxExpanded>0&&integer(maxWork)&&maxWork>0&&finite(maxDistanceM)&&maxDistanceM>0,'BUDGET');
  const start=validEdge(incomingEdge)?edges.get(key(incomingEdge)):null;if(!start)return result('INCOMING-EDGE-UNKNOWN');
  const heap=new Heap(),startKey=key(start),best=new Map([[startKey,0]]),prior=new Map();
  heap.push({edge:start,cost:0,k:startKey});
  let expanded=0,work=0,limitedDistance=false,stopped=null;
  const tick=()=>{if(signal?.aborted){stopped='INTERRUPTED';return false}if(work>=maxWork){stopped='WORK-LIMIT';return false}work++;return true};
  const done=(status,extra={})=>result(status,{expanded,work,searchPerformed:true,...extra});
  // Ordered target ordinals are indexed once during binding. Binary search
  // avoids scanning every remaining original point on a long route.
  function goal(a){
   const list=targets.get(a.to)??[];let lo=0,hi=list.length;
   while(lo<hi){if(!tick())return null;const m=(lo+hi)>>1;if(list[m]<currentOrdinal)lo=m+1;else hi=m}
   for(let j=lo;j<list.length;j++){if(!tick())return null;const i=list[j];if(can(a,route[i]))return i}
   return null
  }
  while(heap.a.length){
   if(!tick())return done(stopped);
   const cur=heap.pop();if(best.get(cur.k)!==cur.cost)continue;
   if(expanded>=maxExpanded)return done('WORK-LIMIT');
   expanded++;
   const target=goal(cur.edge);if(stopped)return done(stopped);
   if(target!==null){
    const chain=[];let k=cur.k;
    while(k!==startKey){if(!tick())return done(stopped);const p=prior.get(k);ck(p&&chain.length<edges.size,'CHAIN');chain.push(p.edge);k=p.parent}
    chain.reverse();
    // Independent R32P verification: the original exit transition, every
    // step of the detour and current/target ordinals are all checked again.
    const checked=checkRejoin({selectedBindingId,incomingEdge:start,detourEdges:chain,currentOrdinal,targetOrdinal:target,signal});
    if(signal?.aborted||checked.status==='INTERRUPTED')return done('INTERRUPTED');
    if(!checked.candidateAccepted||!finite(checked.distanceM)||Math.abs(checked.distanceM-cur.cost)>1e-6*Math.max(1,cur.cost)||checked.transitionCount!==chain.length+1)return done('POSTCHECK-REFUSED');
    return done('V4-REJOIN-CALCULATION-CANDIDATE',{candidateAccepted:true,candidateDistanceM:checked.distanceM,transitionCount:checked.transitionCount,zeroDetour:chain.length===0,targetAdvanceEdges:target-currentOrdinal,postcheckPassed:true})
   }
   for(const next of adj.get(cur.edge.to)??[]){
    if(!tick())return done(stopped);
    if(!can(cur.edge,next))continue;
    const k=key(next),d=cur.cost+costs.get(k);ck(finite(d),'DISTANCE');
    if(d>maxDistanceM){limitedDistance=true;continue}
    if(d>=(best.get(k)??Infinity))continue;
    best.set(k,d);prior.set(k,{parent:cur.k,edge:next});heap.push({edge:next,cost:d,k})
   }
  }
  return done(limitedDistance?'DISTANCE-LIMIT':'NO-CANDIDATE-IN-VERIFIED-SET')
 }
 return search
}

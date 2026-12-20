// Experimental edge-state search on R29G only. No integration with route/navigation UI.
import {metres} from '../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0;
const valid=e=>e&&[e.from,e.to,e.wayId].every(int)&&e.from!==e.to;
const key=e=>e.from+':'+e.to+':'+e.wayId;
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const guard=()=>({routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false,roadIdentityProven:false,gpsAssociationProven:false,networkCompletenessProven:false,voiceAllowed:false,cadenceTarget:null});
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].cost<=v.cost)break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].cost<a[j].cost)j++;if(a[j].cost>=last.cost)break;a[i]=a[j];i=j}a[i]=last}return v}
}
const copy=e=>({from:e.from,to:e.to,wayId:e.wayId});
export function createTurnStateSearch(pilot,nodes){
 ck(pilot?.summary?.schema==='R29G-turn-source-pilot-v1'&&pilot.summary.routingAuthorized===false&&pilot.summary.activationAuthorized===false&&pilot.summary.routeGuidanceActive===false&&Array.isArray(pilot.remainingEdges)&&typeof pilot.transition==='function'&&nodes instanceof Map,'PILOTE-NON-QUALIFIE');
 const edges=new Map(),adj=new Map(),costs=new Map();
 for(const e of pilot.remainingEdges){ck(valid(e)&&!edges.has(key(e))&&point(nodes.get(e.from))&&point(nodes.get(e.to)),'ARETE');const k=key(e),d=metres(nodes.get(e.from),nodes.get(e.to));ck(Number.isFinite(d)&&d>0,'LONGUEUR');const frozen=Object.freeze(copy(e));edges.set(k,frozen);costs.set(k,d);const a=adj.get(e.from)??[];a.push(frozen);adj.set(e.from,a)}
 // Preserve the more restrictive immediate-reversal rule of existing local rejoin.
 const can=(a,b)=>a.to===b.from&&b.to!==a.from&&pilot.transition(a,b);
 const lookup=e=>valid(e)?edges.get(key(e)):undefined;
 const result=(reason,expanded=0,work=0,route=null)=>({reason,expanded,work,route,...guard()});
 function search(incoming,{advance,goal,maxExpanded=25000,maxWork=250000,signal}){
  ck(Number.isSafeInteger(maxExpanded)&&maxExpanded>0&&Number.isSafeInteger(maxWork)&&maxWork>0,'BUDGET');
  if(signal?.aborted)return result('INTERRUPTED');
  const start=lookup(incoming);if(!start)return result('INCOMING-EDGE-UNKNOWN');
  const heap=new Heap(),id=(e,stage)=>key(e)+'|'+stage,initial=id(start,0),best=new Map([[initial,0]]),prior=new Map();
  heap.push({cost:0,edge:start,stage:0,ident:initial});let expanded=0,work=0;
  while(heap.a.length){
   if(signal?.aborted)return result('INTERRUPTED',expanded,work);
   if(work>=maxWork)return result('WORK-LIMIT',expanded,work);work++;
   const cur=heap.pop();if(best.get(cur.ident)!==cur.cost)continue;
   if(expanded>=maxExpanded)return result('WORK-LIMIT',expanded,work);expanded++;
   let goalLimited=false,goalInterrupted=false;
   const tickGoal=()=>{if(signal?.aborted){goalInterrupted=true;return false}if(work>=maxWork){goalLimited=true;return false}work++;return true};
   const target=goal(cur.edge,cur.stage,cur.ident!==initial,tickGoal);
   if(goalInterrupted)return result('INTERRUPTED',expanded,work);
   if(goalLimited)return result('WORK-LIMIT',expanded,work);
   if(target){
    const chain=[];let k=cur.ident;while(k!==initial){const prev=prior.get(k);ck(prev,'CHAINE');chain.push(prev.edge);k=prev.parent}chain.reverse();
    let a=start;for(const b of chain){ck(can(a,b),'TRANSITION-POSTCHECK');a=b}
    if(target.outgoingEdge)ck(can(a,target.outgoingEdge),'RACCORD-POSTCHECK');
    return result('CANDIDATE',expanded,work,{edges:chain.map(copy),distanceM:cur.cost,...(target.outgoingEdge?{rejoinOrdinal:target.ordinal,outgoingEdge:copy(target.outgoingEdge)}:{})});
   }
   for(const next of adj.get(cur.edge.to)??[]){
    if(signal?.aborted)return result('INTERRUPTED',expanded,work);
    if(work>=maxWork)return result('WORK-LIMIT',expanded,work);work++;
    if(!can(cur.edge,next))continue;
    const stage=advance(cur.stage,next),ident=id(next,stage),d=cur.cost+costs.get(key(next));
    ck(Number.isFinite(d),'LONGUEUR-CUMULEE');if(d>=(best.get(ident)??Infinity))continue;
    best.set(ident,d);prior.set(ident,{parent:cur.ident,edge:next});heap.push({cost:d,edge:next,stage,ident})
   }
  }
  return result('NO-CANDIDATE-IN-PILOT',expanded,work)
 }
 function planWaypoints({incomingEdge,waypoints,maxExpanded,maxWork,signal}={}){
  ck(Array.isArray(waypoints)&&waypoints.length&&waypoints.every(int)&&waypoints.every((x,i)=>i===0||x!==waypoints[i-1]),'WAYPOINTS');
  const targets=[...waypoints];
  return search(incomingEdge,{maxExpanded,maxWork,signal,advance:(stage,next)=>next.to===targets[stage]?stage+1:stage,goal:(_,stage,moved)=>moved&&stage===targets.length?{}:null})
 }
 function rejoin({incomingEdge,originalEdges,currentOrdinal,maxExpanded,maxWork,signal}={}){
  ck(Array.isArray(originalEdges)&&originalEdges.length&&Number.isSafeInteger(currentOrdinal)&&currentOrdinal>=0&&currentOrdinal<originalEdges.length,'PARCOURS');
  if(signal?.aborted)return result('INTERRUPTED');
  const original=originalEdges.map(lookup);
  // Never silently repair or alter an invalid prepared original.
  if(original.some(x=>!x)||original.some((e,i)=>i>0&&!can(original[i-1],e)))return result('ORIGINAL-NOT-QUALIFIED');
  const goals=new Map();for(let i=currentOrdinal;i<original.length;i++){const outgoingEdge=original[i],a=goals.get(outgoingEdge.from)??[];a.push({ordinal:i,outgoingEdge});goals.set(outgoingEdge.from,a)}
  return search(incomingEdge,{maxExpanded,maxWork,signal,advance:stage=>stage,goal:(e,stage,moved,tick)=>{for(const t of goals.get(e.to)??[]){if(!tick())return null;if(can(e,t.outgoingEdge))return t}return null}})
 }
 return {planWaypoints,rejoin};
}

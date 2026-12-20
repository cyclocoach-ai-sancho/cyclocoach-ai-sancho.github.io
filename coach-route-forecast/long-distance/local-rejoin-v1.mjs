// Directed local candidate search. Only called on private verified window graph capabilities.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
export const directedKey=e=>[e.from,e.to,e.wayId].join(':');
const ck=(b,m)=>{if(!b)throw Error(m)};
const guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null,roadIdentityProven:false,gpsAssociationProven:false,networkCompletenessProven:false});
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=last[0])break;a[i]=a[j];i=j}a[i]=last}return v}
}
export function localRejoin({window,nodes,edges,revision,generation,side=0},{incomingEdge,currentOrdinal,targets,maxDistanceM=5000,maxExpanded=25000,signal}={}){
 const base={...guard(),route:null,expanded:0};
 ck(nodes instanceof Map&&edges instanceof Map&&Number.isSafeInteger(currentOrdinal)&&currentOrdinal>=window.firstOrdinal&&currentOrdinal<=window.lastOrdinal&&Array.isArray(targets)&&targets.length<=10000&&Number.isFinite(maxDistanceM)&&maxDistanceM>0&&maxDistanceM<=20000&&Number.isSafeInteger(maxExpanded)&&maxExpanded>0&&maxExpanded<=100000,'LOCAL-PARAMETRES');
 if(!incomingEdge||!edges.has(directedKey(incomingEdge)))return {...base,reason:'DEPART-NON-CORROBORE'};
 const adj=new Map();for(const e of edges.values()){if(!adj.has(e.from))adj.set(e.from,[]);adj.get(e.from).push(e)}
 const goals=new Map();for(const t of targets){ck(t&&Number.isSafeInteger(t.ordinal)&&t.outgoingEdge,'LOCAL-CIBLES');const out=edges.get(directedKey(t.outgoingEdge));if(!out||t.ordinal<currentOrdinal||t.ordinal>window.lastOrdinal)continue;if(!goals.has(out.from))goals.set(out.from,[]);goals.get(out.from).push({out,ordinal:t.ordinal})}
 if(!goals.size)return {...base,reason:'AUCUNE-REPRISE-AVAL'};
 const start=edges.get(directedKey(incomingEdge)),initial=directedKey(start),heap=new Heap(),cost=new Map([[initial,0]]),prior=new Map();heap.push([0,start]);let expanded=0;
 while(heap.a.length){if(signal?.aborted)return {...base,reason:'LOCAL-INTERROMPU',expanded};const [len,e]=heap.pop(),id=directedKey(e);if(cost.get(id)!==len)continue;
  if(expanded>=maxExpanded)return {...base,reason:'LIMITE-CALCUL',expanded};expanded++;
  const eligible=(goals.get(e.to)??[]).filter(g=>g.out.to!==e.from).sort((a,b)=>a.ordinal-b.ordinal);
  if(eligible.length){const path=[];let s=id;while(s!==initial){const q=prior.get(s);ck(q,'LOCAL-CHAINE');path.push({from:q.edge.from,to:q.edge.to,wayId:q.edge.wayId,window:side,transition:false});s=q.prev}path.reverse();return {...base,reason:'RACCORDEMENT-CANDIDAT',expanded,route:{edges:path,distanceM:len,rejoinOrdinal:eligible[0].ordinal,outgoingEdge:{...eligible[0].out},revision,generation}}}
  for(const n of adj.get(e.to)??[]){if(n.to===e.from)continue;const d=metres(nodes.get(n.from),nodes.get(n.to));if(!Number.isFinite(d)||d<1)continue;const nd=len+d,nid=directedKey(n);if(nd>maxDistanceM||nd>=(cost.get(nid)??Infinity))continue;cost.set(nid,nd);prior.set(nid,{prev:id,edge:n});heap.push([nd,n])}
 }
 return {...base,reason:'AUCUN-RACCORDEMENT-DANS-ZONE',expanded}
}

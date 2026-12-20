// R28K: bounded offline candidate across two contiguous map windows.
// No GPS association, turn-by-turn directions or active routing is authorized.
import {verifyPack,buildCandidateGraph,segmentCovered,validBox} from '../../coach-route-choice/legacy/package.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {coversBox,windowsFromJourney} from './zone-windows-v1.mjs';
import {revisionKey} from './map-catalog-v1.mjs';
import {localRejoin} from './local-rejoin-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)}, key=e=>[e.from,e.to,e.wayId].join(':'),eq=(a,b)=>a.lat===b.lat&&a.lon===b.lon&&a.ele===b.ele;
const prepared=new WeakMap();
const guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null,roadIdentityProven:false,gpsAssociationProven:false,networkCompletenessProven:false});
const intersect=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
function validatePair(a,b){ck(a?.schema==='CCAI-zone-window-v1'&&b?.schema===a.schema&&b.index===a.index+1&&a.originalDigest===b.originalDigest&&b.reason==='CONTINUITE-TECHNIQUE'&&a.lastOrdinal===b.firstOrdinal&&eq(a.last,b.first)&&validBox(a.bbox)&&validBox(b.bbox),'ZONE-RUPTURE')}
export async function pairFromJourney(store,id,windowIndex,options={}){
 ck(Number.isSafeInteger(windowIndex)&&windowIndex>=0,'ZONE-INDEX');let first=null;
 for await(const w of windowsFromJourney(store,id,options)){if(w.index===windowIndex)first=w;else if(w.index===windowIndex+1){validatePair(first,w);return [first,w]}}
 throw Error('ZONE-SUIVANTE-ABSENTE');
}
const edgeMap=(graph,box)=>new Map(graph.edges.filter(e=>segmentCovered(graph.nodes.get(e.from),graph.nodes.get(e.to),[box])).map(e=>[key(e),e]));
// Pair provider must be pinned for the whole operation, not a mutable "latest" map.
export async function preparePair(first,second,pinned,{maxPairBytes=32*1024*1024,maxPacks=64,signal}={}){
 validatePair(first,second);ck(pinned?.state&&typeof pinned.forWindow==='function'&&Number.isSafeInteger(maxPairBytes)&&maxPairBytes>0&&Number.isSafeInteger(maxPacks)&&maxPacks>0&&maxPacks<=128,'ZONE-CATALOGUE');
 const byId=new Map(),sets=[],bytesById=new Map();let total=0;
 for(const w of [first,second]){const bodies=[],seen=new Set(),boxes=[];
  for await(const raw of pinned.forWindow(w)){
   ck(!signal?.aborted&&typeof raw==='string'&&raw.length<=16*1024*1024,'ZONE-INTERROMPUE-OU-PAQUET');
   const {body,meta}=await verifyPack(raw);ck(await revisionKey(meta)===pinned.state.key&&intersect(w.bbox,meta.bbox)&&!seen.has(meta.id),'ZONE-REVISION');
   seen.add(meta.id);boxes.push(meta.bbox);const old=byId.get(meta.id);
   if(old)ck(bytesById.get(meta.id).sha===meta.sha256,'ZONE-CONFLIT');
   else{ck(byId.size<maxPacks&&total+meta.bytes<=maxPairBytes,'ZONE-BUDGET');byId.set(meta.id,body);bytesById.set(meta.id,{sha:meta.sha256,bytes:meta.bytes});total+=meta.bytes}
   bodies.push(byId.get(meta.id));
  }
  ck(coversBox(w.bbox,boxes),'ZONE-NON-COUVERTE');sets.push(bodies)
 }
 ck(!signal?.aborted,'ZONE-INTERROMPUE');
 // The merged graph rejects contradictory OSM IDs, and excludes ALL ways involved
 // in known restrictions. Never loosen this conservative policy at a zone boundary.
 const union=buildCandidateGraph([...byId.values()]),accepted=new Set(union.edges.map(key));
 const sides=sets.map((p,i)=>{const graph=buildCandidateGraph(p);return new Map([...edgeMap(graph,[first,second][i].bbox)].filter(([k])=>accepted.has(k)))});
 const shared=new Set([...sides[0].keys()].filter(k=>sides[1].has(k)));
 ck(shared.size>0,'ZONE-SANS-TRANSITION');
 const cap=Object.freeze({revision:pinned.state.key,generation:pinned.state.generation,sharedDirectedEdges:shared.size,encodedBytes:total,packCount:byId.size,...guard()});prepared.set(cap,{first:structuredClone(first),second:structuredClone(second),revision:cap.revision,generation:cap.generation,nodes:union.nodes,sides,shared,...guard()});return cap
}
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=last[0])break;a[i]=a[j];i=j}a[i]=last}return v}
}
// Incoming and outgoing directed edge IDs are supplied by a separate association;
// they are not derived from unqualified raw GPS here. Immediate U-turns refused.
// Change sides only after traversing an exact shared directed edge.
export function rejoinPair(cap,{incomingEdge,currentOrdinal,targets,maxDistanceM=5000,maxExpanded=25000,signal}={}){
 const base={...guard(),route:null,expanded:0};const pair=prepared.get(cap);
 ck(pair?.routingAuthorized===false&&pair.sides?.length===2&&pair.shared instanceof Set&&pair.nodes instanceof Map,'ZONE-GRAPHE');
 ck(Number.isSafeInteger(currentOrdinal)&&currentOrdinal>=pair.first.firstOrdinal&&currentOrdinal<=pair.first.lastOrdinal&&Array.isArray(targets)&&targets.length<=10000&&Number.isFinite(maxDistanceM)&&maxDistanceM>0&&maxDistanceM<=20000&&Number.isSafeInteger(maxExpanded)&&maxExpanded>0&&maxExpanded<=100000,'ZONE-PARAMETRES');
 if(!incomingEdge||!pair.sides[0].has(key(incomingEdge)))return {...base,reason:'DEPART-NON-CORROBORE'};
 const adj=pair.sides.map(side=>{const a=new Map();for(const e of side.values()){if(!a.has(e.from))a.set(e.from,[]);a.get(e.from).push(e)}return a});
 const goals=new Map();for(const t of targets){ck(t&&Number.isSafeInteger(t.ordinal)&&t.outgoingEdge,'ZONE-CIBLES');const out=pair.sides[1].get(key(t.outgoingEdge));if(!out||t.ordinal<Math.max(currentOrdinal,pair.second.firstOrdinal)||t.ordinal>pair.second.lastOrdinal)continue;if(!goals.has(out.from))goals.set(out.from,[]);goals.get(out.from).push({out,ordinal:t.ordinal})}
 if(!goals.size)return {...base,reason:'AUCUNE-REPRISE-AVAL'};
 const start=pair.sides[0].get(key(incomingEdge)),sid=(side,e)=>side+'|'+key(e),initial=sid(0,start),heap=new Heap(),cost=new Map([[initial,0]]),prior=new Map();
 heap.push([0,0,start]);let expanded=0;
 while(heap.a.length){if(signal?.aborted)return {...base,reason:'ZONE-INTERROMPUE',expanded};const [len,side,e]=heap.pop(),id=sid(side,e);if(cost.get(id)!==len)continue;
  if(expanded>=maxExpanded)return {...base,reason:'LIMITE-CALCUL',expanded};expanded++;
  if(side===1){const eligible=(goals.get(e.to)??[]).filter(g=>g.out.to!==e.from).sort((a,b)=>a.ordinal-b.ordinal);if(eligible.length){
   const edges=[];let s=id;while(s!==initial){const q=prior.get(s);ck(q,'ZONE-CHAINE');edges.push({from:q.edge.from,to:q.edge.to,wayId:q.edge.wayId,window:q.side,transition:q.transition});s=q.prev}edges.reverse();return {...base,reason:'RACCORDEMENT-CANDIDAT',expanded,route:{edges,distanceM:len,rejoinOrdinal:eligible[0].ordinal,outgoingEdge:{...eligible[0].out},revision:pair.revision,generation:pair.generation}}
  }}
  for(const n of adj[side].get(e.to)??[]){if(n.to===e.from)continue;const d=metres(pair.nodes.get(n.from),pair.nodes.get(n.to));if(!Number.isFinite(d)||d<1)continue;const nd=len+d;if(nd>maxDistanceM)continue;
   for(const nextSide of side===0&&pair.shared.has(key(n))?[0,1]:[side]){const nid=sid(nextSide,n);if(nd>=(cost.get(nid)??Infinity))continue;cost.set(nid,nd);prior.set(nid,{prev:id,edge:n,side:side===0?0:1,transition:nextSide!==side});heap.push([nd,nextSide,n])}
  }
 }
 return {...base,reason:'AUCUN-RACCORDEMENT-DANS-ZONES',expanded};
}

// Read-only copy for passive association. The private verified routing graph is never exposed.
export function pairObservationEvidence(cap){
 const p=prepared.get(cap);ck(p,'ZONE-GRAPHE');
 return {first:structuredClone(p.first),second:structuredClone(p.second),revision:p.revision,generation:p.generation,
  roads:p.sides.map(side=>[...side.values()].map(e=>({from:e.from,to:e.to,wayId:e.wayId,a:{lat:p.nodes.get(e.from).lat,lon:p.nodes.get(e.from).lon},b:{lat:p.nodes.get(e.to).lat,lon:p.nodes.get(e.to).lon}}))),...guard()}
}

// Local recalculation on either already verified side, without crossing a boundary.
export function rejoinPairSide(cap,side,request){
 const p=prepared.get(cap);ck(p&&[0,1].includes(side),'ZONE-GRAPHE');
 return localRejoin({window:side===0?p.first:p.second,nodes:p.nodes,edges:p.sides[side],revision:p.revision,generation:p.generation,side},request)
}

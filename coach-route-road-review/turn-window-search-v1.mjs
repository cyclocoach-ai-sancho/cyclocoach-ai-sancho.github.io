// R29I offline two-window pilot, independent of all active/legacy routing functions.
import {auditTurnSource} from './turn-source-pilot-v1.mjs';
import {buildCandidateGraph,segmentCovered,validBox} from '../coach-route-choice/legacy/package.mjs';
import {coversBox} from '../coach-route-forecast/long-distance/zone-windows-v1.mjs';
import {metres} from '../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,ordinal=x=>Number.isSafeInteger(x)&&x>=0;
const valid=e=>e&&[e.from,e.to,e.wayId].every(int)&&e.from!==e.to;
const key=e=>e.from+':'+e.to+':'+e.wayId,copy=e=>({from:e.from,to:e.to,wayId:e.wayId});
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&(p.ele===null||Number.isFinite(p.ele));
const contains=(b,p)=>p.lat>=b[0]&&p.lat<=b[2]&&p.lon>=b[1]&&p.lon<=b[3];
const restriction=e=>e.type==='relation'&&(e.tags?.type?.startsWith('restriction')||Object.keys(e.tags??{}).some(k=>k.startsWith('restriction')));
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,routeGuidanceActive:false,voiceAllowed:false,cadenceTarget:null,networkCompletenessProven:false,sourceClosureProven:false,gpsAssociationProven:false,roadIdentityProven:false});
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].cost<=v.cost)break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].cost<a[j].cost)j++;if(a[j].cost>=last.cost)break;a[i]=a[j];i=j}a[i]=last}return v}
}
export function prepareTurnWindows(first,second,groups,source,{generation}={}){
 ck([first,second].every(w=>w?.schema==='CCAI-zone-window-v1'&&ordinal(w.index)&&ordinal(w.firstOrdinal)&&ordinal(w.lastOrdinal)&&w.lastOrdinal>w.firstOrdinal&&point(w.first)&&point(w.last)&&validBox(w.bbox)&&contains(w.bbox,w.first)&&contains(w.bbox,w.last)&&/^[a-f0-9]{64}$/.test(w.originalDigest))&&second.index===first.index+1&&second.reason==='CONTINUITE-TECHNIQUE'&&first.originalDigest===second.originalDigest&&first.lastOrdinal===second.firstOrdinal&&first.last.lat===second.first.lat&&first.last.lon===second.first.lon&&first.last.ele===second.first.ele,'ZONE-RUPTURE');
 ck(ordinal(generation)&&Array.isArray(groups)&&groups.length===2&&groups.every(g=>Array.isArray(g)&&g.length),'ZONE-PARAMETRES');
 const byId=new Map();
 for(let side=0;side<2;side++){
  const g=groups[side],w=[first,second][side],seen=new Set();
  for(const p of g){ck(!seen.has(p.id),'ZONE-DOUBLON');seen.add(p.id);if(byId.has(p.id))ck(canonical(byId.get(p.id))===canonical(p),'ZONE-CONFLIT');else byId.set(p.id,p)}
  ck(coversBox(w.bbox,g.map(p=>p.bbox)),'ZONE-NON-COUVERTE');
 }
 const packs=[...byId.values()],pilot=auditTurnSource(packs,source),union=buildCandidateGraph(packs),allowed=new Set(pilot.remainingEdges.map(key));
 const sides=groups.map((g,i)=>{const shadow=buildCandidateGraph(g.map(p=>({...p,elements:p.elements.filter(e=>!restriction(e))})));return new Map(shadow.edges.filter(e=>allowed.has(key(e))&&segmentCovered(shadow.nodes.get(e.from),shadow.nodes.get(e.to),[[first,second][i].bbox])).map(e=>[key(e),Object.freeze(copy(e))]))});
 const shared=new Set([...sides[0].keys()].filter(k=>sides[1].has(k)));ck(shared.size>0,'ZONE-SANS-TRANSITION');
 const adj=sides.map(side=>{const m=new Map();for(const e of side.values()){const a=m.get(e.from)??[];a.push(e);m.set(e.from,a)}return m});
 const weights=new Map();for(const side of sides)for(const e of side.values()){const d=metres(union.nodes.get(e.from),union.nodes.get(e.to));ck(d>0&&Number.isFinite(d),'LONGUEUR');weights.set(key(e),d)}
 const can=(a,b)=>a.to===b.from&&a.from!==b.to&&pilot.transition(a,b);
 const binding=Object.freeze({dataset:source.dataset,snapshot:source.snapshot,generation,originalDigest:first.originalDigest,firstOrdinal:first.firstOrdinal,seamOrdinal:first.lastOrdinal,lastOrdinal:second.lastOrdinal});
 const summary=Object.freeze({schema:'R29I-turn-window-pilot-v1',...binding,sharedDirectedEdges:shared.size,sideDirectedEdges:sides.map(s=>s.size),packCount:packs.length,compiledRestrictions:pilot.summary.compiled,unresolvedRestrictions:pilot.summary.unresolved,...guard()});
 const result=(reason,expanded=0,work=0,route=null)=>({reason,expanded,work,route,...guard()});
 function rejoin({incomingEdge,currentOrdinal,targets,expectedDataset,expectedSnapshot,expectedGeneration,expectedOriginalDigest,maxExpanded=25000,maxWork=250000,signal}={}){
  if(expectedDataset!==binding.dataset||expectedSnapshot!==binding.snapshot||expectedGeneration!==binding.generation||expectedOriginalDigest!==binding.originalDigest)return result('STALE-BINDING');
  ck(ordinal(currentOrdinal)&&currentOrdinal>=binding.firstOrdinal&&currentOrdinal<=binding.seamOrdinal&&Array.isArray(targets)&&targets.every(t=>ordinal(t?.ordinal)&&valid(t.outgoingEdge))&&Number.isSafeInteger(maxExpanded)&&maxExpanded>0&&Number.isSafeInteger(maxWork)&&maxWork>0,'ZONE-REQUETE');
  if(signal?.aborted)return result('INTERRUPTED');
  const start=valid(incomingEdge)?sides[0].get(key(incomingEdge)):undefined;if(!start)return result('INCOMING-EDGE-UNKNOWN');
  const goals=new Map();for(const t of targets){const outgoingEdge=sides[1].get(key(t.outgoingEdge));if(!outgoingEdge||t.ordinal<Math.max(currentOrdinal,binding.seamOrdinal)||t.ordinal>binding.lastOrdinal)continue;const a=goals.get(outgoingEdge.from)??[];a.push({ordinal:t.ordinal,outgoingEdge});goals.set(outgoingEdge.from,a)}
  if(!goals.size)return result('NO-FORWARD-TARGET');for(const a of goals.values())a.sort((x,y)=>x.ordinal-y.ordinal);
  const heap=new Heap(),id=(side,e)=>side+'|'+key(e),initial=id(0,start),best=new Map([[initial,0]]),prior=new Map();
  heap.push({cost:0,side:0,edge:start,ident:initial});let expanded=0,work=0;
  while(heap.a.length){
   if(signal?.aborted)return result('INTERRUPTED',expanded,work);
   if(work>=maxWork)return result('WORK-LIMIT',expanded,work);work++;
   const cur=heap.pop();if(best.get(cur.ident)!==cur.cost)continue;
   if(expanded>=maxExpanded)return result('WORK-LIMIT',expanded,work);expanded++;
   if(cur.side===1){
    for(const t of goals.get(cur.edge.to)??[]){
     if(signal?.aborted)return result('INTERRUPTED',expanded,work);
     if(work>=maxWork)return result('WORK-LIMIT',expanded,work);work++;
     if(!can(cur.edge,t.outgoingEdge))continue;
     const chain=[];let k=cur.ident;while(k!==initial){const prev=prior.get(k);ck(prev,'CHAINE');chain.push(prev);k=prev.parent}chain.reverse();
     let prev=start,side=0,crossed=0;
     for(const q of chain){ck(q.side===side&&sides[side].has(key(q.edge))&&can(prev,q.edge),'TRANSITION-POSTCHECK');if(q.cross){ck(side===0&&shared.has(key(q.edge)),'FRONTIERE-POSTCHECK');side=1;crossed++}prev=q.edge}
     ck(crossed===1&&side===1&&sides[1].has(key(t.outgoingEdge))&&can(prev,t.outgoingEdge),'RACCORD-POSTCHECK');
     return result('CANDIDATE',expanded,work,{edges:chain.map(q=>({...copy(q.edge),window:q.side,transition:q.cross})),distanceM:cur.cost,rejoinOrdinal:t.ordinal,outgoingEdge:copy(t.outgoingEdge),dataset:binding.dataset,snapshot:binding.snapshot,generation:binding.generation,originalDigest:binding.originalDigest});
    }
   }
   for(const next of adj[cur.side].get(cur.edge.to)??[]){
    if(signal?.aborted)return result('INTERRUPTED',expanded,work);
    if(work>=maxWork)return result('WORK-LIMIT',expanded,work);work++;
    if(!can(cur.edge,next))continue;
    const d=cur.cost+weights.get(key(next));ck(Number.isFinite(d),'LONGUEUR-CUMULEE');
    for(const side of cur.side===0&&shared.has(key(next))?[0,1]:[cur.side]){
     const ident=id(side,next);if(d>=(best.get(ident)??Infinity))continue;best.set(ident,d);prior.set(ident,{parent:cur.ident,edge:next,side:cur.side,cross:cur.side!==side});heap.push({cost:d,side,edge:next,ident})
    }
   }
  }
  return result('NO-CANDIDATE-IN-WINDOWS',expanded,work)
 }
 // Private diagnostic copy: does not prove a GPX ordinal belongs to an edge.
 function diagnosticEdges(){return {sides:sides.map(s=>[...s.values()].map(copy)),shared:[...shared]}}
 return {summary,rejoin,diagnosticEdges}
}

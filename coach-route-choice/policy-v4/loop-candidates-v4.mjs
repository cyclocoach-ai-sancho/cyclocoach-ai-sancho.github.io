// Independent V4 loop generator: simple closed cycles, full transition checks, no live routing.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {searchRootedWaypoints} from './rooted-waypoint-search-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,pair=(a,b)=>a<b?a+':'+b:b+':'+a;
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const copy=e=>({from:e.from,to:e.to,wayId:e.wayId});
const guard=()=>({actualDepartureKnown:false,gpsAssociationProven:false,networkCompletenessProven:false,roadIdentityProven:false,surfaceProvenByClass:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false});
const preferenceCost=Object.freeze({'CYCLEWAY':0,'LOCAL-ROAD':.1,'LOCAL-DESSERTE':.15,'SECONDARY-ROAD':.45,'MAIN-ROAD':1,'OTHER-QUALIFIED':.4});
export function generateLoopsV4(graph,{root=null,minKm=10,maxKm=100,targetKm=(minKm+maxKm)/2,maxWork=3000000,maxCandidates=5000,limit=3,maxOverlap=.7,rootWaypoints=false,signal}={}){
 ck(graph?.profile==='road-exclusion-v4'&&graph.summary?.schema==='R29M-source-candidate-v4-v1'&&graph.routingAuthorized===false&&graph.routeGuidanceActive===false&&graph.activationAuthorized===false&&graph.nodes instanceof Map&&Array.isArray(graph.edges)&&typeof graph.transition==='function','GRAPH');
 ck(Number.isFinite(minKm)&&minKm>0&&Number.isFinite(maxKm)&&maxKm>=minKm&&Number.isFinite(targetKm)&&targetKm>=minKm&&targetKm<=maxKm&&int(maxWork)&&int(maxCandidates)&&typeof rootWaypoints==='boolean'&&int(limit)&&limit<=20&&Number.isFinite(maxOverlap)&&maxOverlap>=0&&maxOverlap<=1&&(root===null||int(root)&&graph.nodes.has(root)),'PARAMETERS');
 let waypointSearch=null,work=0,limited=false,interrupted=false,checked=0,qualified=0,ambiguous=0,coreNodes=0,componentCount=0;
 const candidates=[],seenCycles=new Set(),links=new Map(),adj=new Map();
 function tick(){if(signal?.aborted){interrupted=true;return false}if(work>=maxWork){limited=true;return false}work++;return true}
 const stopped=()=>limited||interrupted;
 const summary=()=>({schema:'R29O-loop-candidates-v4-v1',checked,qualified,inRange:candidates.length,coreNodes,componentCount,waypointSearch,ambiguousPhysicalLinks:ambiguous,work,limited,interrupted,exhaustive:false,actualDepartureNodeProvided:root!==null,...guard()});
 const result=selected=>({summary:summary(),candidates:selected.map(({physical,score,...x})=>x)});
 const put=(a,b)=>{const s=adj.get(a)??new Set();s.add(b);adj.set(a,s)};
 for(const e of graph.edges){
  if(!tick())return result([]);
  ck([e.from,e.to,e.wayId].every(int)&&e.from!==e.to&&point(graph.nodes.get(e.from))&&point(graph.nodes.get(e.to))&&Object.hasOwn(preferenceCost,e.preference),'EDGE');
  const len=metres(graph.nodes.get(e.from),graph.nodes.get(e.to));ck(len>0&&Number.isFinite(len),'EDGE-LENGTH');
  const k=pair(e.from,e.to),l=links.get(k)??{len,dirs:new Map(),way:e.wayId,ambiguous:false};
  if(l.way!==e.wayId||l.dirs.has(e.from))l.ambiguous=true;l.dirs.set(e.from,e);links.set(k,l)
 }
 for(const [k,l] of links){if(!tick())return result([]);if(l.ambiguous){ambiguous++;continue}const [a,b]=k.split(':').map(Number);put(a,b);put(b,a)}
 // Degree-one branches cannot be part of a simple loop. Never fabricate return spurs.
 const peel=[...adj.keys()].filter(a=>adj.get(a).size<2);
 for(let i=0;i<peel.length;i++){if(!tick())return result([]);const a=peel[i],ns=adj.get(a);if(!ns)continue;for(const b of ns){if(!tick())return result([]);const s=adj.get(b);s.delete(a);if(s.size===1)peel.push(b)}adj.delete(a)}
 coreNodes=adj.size;
 if(root!==null&&!adj.has(root))return result([]);
 const components=[],visited=new Set();
 for(const a of adj.keys()){if(visited.has(a))continue;const q=[a];visited.add(a);
  for(let i=0;i<q.length;i++)for(const b of adj.get(q[i])){if(!tick())return result([]);if(!visited.has(b)){visited.add(b);q.push(b)}}
  if(root===null||q.includes(root))components.push(q)
 }
 componentCount=components.length;
 function cycleNodes(a,b,parent,depth){const left=[],right=[];let x=a,y=b;
  while(depth.get(x)>depth.get(y)){if(!tick())return null;left.push(x);x=parent.get(x)}
  while(depth.get(y)>depth.get(x)){if(!tick())return null;right.push(y);y=parent.get(y)}
  while(x!==y){if(!tick())return null;left.push(x);right.push(y);x=parent.get(x);y=parent.get(y)}
  left.push(x);return left.concat(right.reverse())
 }
 function admit(cycle){
  if(!cycle||cycle.length<3||new Set(cycle).size!==cycle.length||root!==null&&!cycle.includes(root))return;
  const es=[],physical=[];let len=0;
  for(let i=0;i<cycle.length;i++){if(!tick())return;const k=pair(cycle[i],cycle[(i+1)%cycle.length]),l=links.get(k);if(!l||l.ambiguous)return;physical.push(k);es.push(l);len+=l.len}
  if(!Number.isFinite(len)||len<minKm*1000||len>maxKm*1000)return;
  const id=[...physical].sort().join('|');if(seenCycles.has(id))return;
  if(seenCycles.size>=maxCandidates){limited=true;return}seenCycles.add(id);checked++;
  const legal=[];
  for(const order of [cycle,[...cycle].reverse()]){
   const at=root===null?0:order.indexOf(root),seq=order.slice(at).concat(order.slice(0,at)),edges=[];let good=true;
   for(let i=0;i<seq.length;i++){if(!tick())return;const l=links.get(pair(seq[i],seq[(i+1)%seq.length])),e=l.dirs.get(seq[i]);if(!e){good=false;break}edges.push(e)}
   if(!good)continue;
   for(let i=0;i<edges.length;i++){if(!tick())return;const e=edges[i],n=edges[(i+1)%edges.length];if(e.from===n.to||!graph.transition(e,n)){good=false;break}}
   if(good)legal.push(edges)
  }
  if(!legal.length)return;qualified++;
  const edges=legal[0];let penalized=0,mainM=0,localM=0,unknownM=0;
  for(const e of edges){if(!tick())return;const l=links.get(pair(e.from,e.to));penalized+=l.len*preferenceCost[e.preference];if(e.preference==='MAIN-ROAD')mainM+=l.len;if(['LOCAL-ROAD','CYCLEWAY'].includes(e.preference))localM+=l.len;if(e.qualification==='ordinary-road-surface-unreported')unknownM+=l.len}
  const distanceKm=len/1000,score=.65*Math.abs(distanceKm-targetKm)/targetKm+.35*penalized/len;
  candidates.push({edges:edges.map(copy),distanceKm,mainRoadKm:mainM/1000,preferredLocalKm:localM/1000,surfaceUnreportedKm:unknownM/1000,elevationGain:edges.every(e=>Number.isFinite(e.elevationGain))?edges.reduce((n,e)=>n+e.elevationGain,0):null,legalDirections:legal.length,physical,score,...guard()})
 }
 // Fundamental cycles from several deterministic spanning trees (BFS and DFS).
 // Heuristic, never claim all possible routes have been enumerated.
 for(const group of components){if(stopped())break;
  const sorted=[...group].sort((a,b)=>a-b),roots=[...new Set([...(root!==null?[root]:[]),sorted[0],sorted.at(-1),sorted[Math.floor(sorted.length/2)]])];
  for(const r of roots)for(const mode of ['BFS','DFS','DEEP','DEEP-REVERSE']){
   if(stopped())break;const parent=new Map([[r,null]]),depth=new Map([[r,0]]),q=[r];let idx=0;
   if(mode.startsWith('DEEP')){
    // Recursive DFS semantics using an explicit stack; vary traversal direction.
    const neighbours=a=>[...adj.get(a)].sort((a,b)=>mode==='DEEP'?a-b:b-a);
    const stack=[{a:r,ns:neighbours(r),i:0}];
    while(stack.length&&!stopped()){
     if(!tick())break;const frame=stack.at(-1);
     if(frame.i===frame.ns.length){stack.pop();continue}
     const b=frame.ns[frame.i++];if(parent.has(b))continue;
     parent.set(b,frame.a);depth.set(b,depth.get(frame.a)+1);stack.push({a:b,ns:neighbours(b),i:0});
    }
   }else while((mode==='DFS'?q.length:idx<q.length)&&!stopped()){
    const a=mode==='DFS'?q.pop():q[idx++];for(const b of adj.get(a)){if(!tick())break;if(!parent.has(b)){parent.set(b,a);depth.set(b,depth.get(a)+1);q.push(b)}}
   }
   if(stopped())break;
   for(const a of parent.keys()){if(stopped())break;for(const b of adj.get(a)){if(!tick())break;if(a>=b||parent.get(a)===b||parent.get(b)===a)continue;admit(cycleNodes(a,b,parent,depth));if(stopped())break}}
  }
 }
 // Preserve the original search; target sparse rooted results with a second method.
 if(rootWaypoints===true&&root!==null&&candidates.length<Math.min(3,limit)&&!stopped())waypointSearch=searchRootedWaypoints({graph,root,component:components[0]??[],adj,links,pair,minKm,maxKm,targetKm,tick,stopped,admit});
 if(interrupted)return result([]);
 candidates.sort((a,b)=>a.score-b.score||Math.abs(a.distanceKm-targetKm)-Math.abs(b.distanceKm-targetKm)||a.distanceKm-b.distanceKm);
 const selected=[];
 for(const a of candidates){if(selected.length>=limit)break;const set=new Set(a.physical);if(selected.every(b=>b.physical.filter(k=>set.has(k)).reduce((n,k)=>n+links.get(k).len,0)/(Math.min(a.distanceKm,b.distanceKm)*1000)<=maxOverlap+1e-12))selected.push(a)}
 return result(selected)
}

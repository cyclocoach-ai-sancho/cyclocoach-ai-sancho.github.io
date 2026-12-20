import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},key=(a,b)=>a<b?a+':'+b:b+':'+a;
export const policy=Object.freeze({minKm:5,maxKm:100,rootsPerComponent:4,maxWork:1000000,maxCycles:3000});
export function analyze(graph,{maxWork=policy.maxWork,minKm=policy.minKm,maxKm=policy.maxKm,onCycle=()=>{},root=null}={}){
 ck(graph?.routingAuthorized===false&&graph.routeGuidanceActive===false&&Number.isSafeInteger(maxWork)&&maxWork>0&&maxWork<=policy.maxWork&&Number.isFinite(minKm)&&Number.isFinite(maxKm)&&minKm>0&&maxKm>=minKm&&maxKm<=100&&typeof onCycle==='function'&&(root===null||Number.isSafeInteger(root)&&graph.nodes.has(root)),'PARAMETRES');
 const links=new Map(),adj=new Map(),put=(a,b)=>{if(!adj.has(a))adj.set(a,new Set());adj.get(a).add(b)};
 for(const e of graph.edges){const len=distance(graph.nodes.get(e.from),graph.nodes.get(e.to));if(!(len>=1))continue;const k=key(e.from,e.to);if(!links.has(k))links.set(k,{a:Math.min(e.from,e.to),b:Math.max(e.from,e.to),len,dirs:new Map()});const l=links.get(k);
 // Multiple distinct ways with the same nodes are ambiguous for an actual route.
 const old=l.dirs.get(e.from);if(old&&old.wayId!==e.wayId)l.ambiguous=true;else l.dirs.set(e.from,e);
 }
 for(const l of links.values())if(!l.ambiguous){put(l.a,l.b);put(l.b,l.a)}
 const visited=new Set(),ci=[],result=[],seen=new Set();let work=0,limited=false,checked=0;
 const tick=()=>{if(work>=maxWork){limited=true;return false}work++;return true};
 // Remove degree-one branches. This does not discard any simple undirected cycle.
 const peel=[...adj.keys()].filter(a=>adj.get(a).size<2);
 for(let i=0;i<peel.length;i++){const a=peel[i],ns=adj.get(a);if(!ns)continue;for(const b of ns){const s=adj.get(b);s.delete(a);if(s.size===1)peel.push(b)}adj.delete(a)}
 for(const a of adj.keys())if(!visited.has(a)){const q=[a];visited.add(a);for(let i=0;i<q.length;i++)for(const b of adj.get(q[i]))if(!visited.has(b)){visited.add(b);q.push(b)}ci.push(q)}
 const admit=cycle=>{
  if(cycle.length<3||new Set(cycle).size!==cycle.length)return;
  const es=cycle.map((a,i)=>links.get(key(a,cycle[(i+1)%cycle.length])));
  if(es.some(l=>!l||l.ambiguous))return;
  const id=es.map(l=>key(l.a,l.b)).sort().join('|');if(seen.has(id))return;seen.add(id);
  if(seen.size>policy.maxCycles){limited=true;return}checked++;
  const forward=es.every((l,i)=>l.dirs.has(cycle[i])),reverse=es.every((l,i)=>l.dirs.has(cycle[(i+1)%cycle.length]));if(!forward&&!reverse)return;
  const direction=forward?cycle:[...cycle].reverse(),edges=direction.map((a,i)=>links.get(key(a,direction[(i+1)%direction.length])).dirs.get(a));
  const len=es.reduce((s,l)=>s+l.len,0)/1000;
  const item={distanceKm:len,edges:edges.length,gain:edges.every(e=>Number.isFinite(e.elevationGain))?edges.reduce((s,e)=>s+e.elevationGain,0):null,physical:es.map(l=>key(l.a,l.b))};
  result.push(item);onCycle({...item,physical:[...item.physical],nodes:[...direction]});
 };
 // Fundamental cycles from diverse deterministic roots; not exhaustive.
 for(const group of ci){if(limited)break;
  const sorted=[...group].sort((a,b)=>a-b),roots=[...new Set([...(root!==null&&group.includes(root)?[root]:[]),sorted[0],sorted.at(-1),sorted[Math.floor(sorted.length/2)],sorted.reduce((a,b)=>adj.get(a).size>=adj.get(b).size?a:b)])];
  for(const root of roots){if(limited)break;const p=new Map([[root,null]]),q=[root];for(let i=0;i<q.length&&!limited;i++)for(const b of adj.get(q[i])){if(!tick())break;if(!p.has(b)){p.set(b,q[i]);q.push(b)}}
   if(limited)break;
   for(const a of q){if(limited)break;for(const b of adj.get(a)){if(!tick())break;if(a>=b||p.get(a)===b||p.get(b)===a)continue;
     const left=[],right=[],anc=new Map();let x=a;while(x!==null){if(!tick())break;anc.set(x,left.length);left.push(x);x=p.get(x)}if(limited)break;
     x=b;while(!anc.has(x)){if(!tick())break;right.push(x);x=p.get(x)}if(limited)break;
     admit(left.slice(0,anc.get(x)+1).concat(right.reverse()));if(limited)break;
   }}
  }
 }
 const sorted=result.sort((a,b)=>b.distanceKm-a.distanceKm),eligible=sorted.filter(x=>x.distanceKm>=minKm&&x.distanceKm<=maxKm),selected=[];
 for(const a of eligible){if(selected.length>=3)break;const set=new Set(a.physical);if(selected.every(b=>b.physical.filter(x=>set.has(x)).reduce((sum,k)=>sum+links.get(k).len,0)/(Math.min(a.distanceKm,b.distanceKm)*1000)<=.7))selected.push(a)}
 const summary=x=>({distanceKm:x.distanceKm,edges:x.edges,elevationGain:x.gain});
 return {coreNodes:adj.size,components:ci.length,checked,directedCycles:sorted.length,inRange:eligible.length,longest:sorted.length?summary(sorted[0]):null,examples:selected.map(summary),work,limited,exhaustive:false,actualDepartureKnown:false,routingAuthorized:false,activationAuthorized:false};
}

// R29R: targeted alternative to fundamental cycles. The caller independently
// qualifies both directions of every returned simple cycle and all restrictions.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const id=e=>e.from+':'+e.to+':'+e.wayId;
const weights=Object.freeze({'CYCLEWAY':0,'LOCAL-ROAD':.1,'LOCAL-DESSERTE':.15,'SECONDARY-ROAD':.45,'MAIN-ROAD':1,'OTHER-QUALIFIED':.4});
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].cost<=v.cost)break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].cost<a[j].cost)j++;if(a[j].cost>=last.cost)break;a[i]=a[j];i=j}a[i]=last}return v}
}
export function searchRootedWaypoints({graph,root,component,adj,links,pair,minKm,maxKm,targetKm,tick,stopped,admit}){
 const stats={waypoints:0,returnSearches:0,cyclesOffered:0};if(!adj.has(root)||stopped())return stats;
 const origin=graph.nodes.get(root),targetM=targetKm*1000,maxM=maxKm*1000;
 // Prefer junctions at varying bearings and radii. Ordering is deterministic,
 // not evidence that these are the user's preferred roads.
 const bins=new Map(),radials=[.30,.20,.40,.48],sectors=12;
 for(const n of component){
  const ns=adj.get(n);
  if(!tick())return stats;if(n===root||ns.size<3)continue;
  const p=graph.nodes.get(n),d=metres(origin,p);if(d<Math.min(150,targetM*.08)||d>maxM*.5)continue;
  const angle=(Math.atan2((p.lon-origin.lon)*Math.cos(origin.lat*Math.PI/180),p.lat-origin.lat)+Math.PI*2)%(Math.PI*2),sector=Math.floor(angle/(Math.PI*2/sectors));
  for(let i=0;i<radials.length;i++){const radius=targetM*radials[i],k=i+':'+sector,cost=Math.abs(d-radius);const old=bins.get(k);if(!old||cost<old.cost||cost===old.cost&&n<old.n)bins.set(k,{n,cost,sector,i})}
 }
 const waypoints=[...new Set([...bins.values()].sort((a,b)=>a.i-b.i||a.sector-b.sector).map(x=>x.n))];stats.waypoints=waypoints.length;if(!waypoints.length)return stats;
 const nextEdges=n=>{const out=[];for(const b of adj.get(n)??[]){const l=links.get(pair(n,b)),e=l.dirs.get(n);if(e)out.push({e,len:l.len})}return out};
 const can=(a,b)=>a.to===b.from&&a.from!==b.to&&graph.transition(a,b);
 const goalSet=new Set(waypoints);
 // Arrival state is the exact incoming directed edge; constraints cannot disappear
 // at a junction. Explicit edge lengths retain the physical distance budget.
 function search({seeds,stopAt=null,ban=null,maxLength=Infinity,firstEdge=null,goals=null,goalLimit=2}){
  const heap=new Heap(),best=new Map(),arrivals=new Map();let final=null;
  for(const s of seeds){const k=id(s.edge),v={...s,k};best.set(k,v);heap.push(v)}
  while(heap.a.length&&!stopped()){
   if(!tick())break;const u=heap.pop();if(best.get(u.k)!==u)continue;
   if(goals?.has(u.edge.to)){
    const a=arrivals.get(u.edge.to)??[];if(a.length<goalLimit){a.push(u);arrivals.set(u.edge.to,a)}
   }
   if(stopAt!==null&&u.edge.to===stopAt){if(can(u.edge,firstEdge)){final=u;break}continue}
   for(const {e,len} of nextEdges(u.edge.to)){
    if(!tick())break;
    if((e.to===root&&stopAt!==root)||ban?.has(e.to)||!can(u.edge,e))continue;
    const length=u.length+len;if(length>maxLength)continue;
    const cost=u.cost+len*(1+.35*weights[e.preference]),k=id(e);
    if(cost>=(best.get(k)?.cost??Infinity))continue;
    const v={edge:e,k,length,cost,prior:u};best.set(k,v);heap.push(v)
   }
  }
  return {arrivals,final}
 }
 const seeds=nextEdges(root).map(({e,len})=>({edge:e,length:len,cost:len*(1+.35*weights[e.preference]),prior:null})).filter(s=>s.length<=maxM*.9);
 const outward=search({seeds,maxLength:maxM*.85,goals:goalSet});
 function chain(last){const a=[];for(let u=last;u;u=u.prior){if(!tick())return null;a.push(u.edge)}return a.reverse()}
 for(const waypoint of waypoints){
  if(stopped())break;
  for(const arrive of outward.arrivals.get(waypoint)??[]){
   if(stopped())break;const path=chain(arrive);if(!path)break;
   const nodes=[root,...path.map(e=>e.to)];if(new Set(nodes).size!==nodes.length)continue;
   const ban=new Set(nodes.slice(1)); // forbid all outward vertices, including waypoint, on return
   const first=path[0],remaining=maxM-arrive.length;if(remaining<=0)continue;
   stats.returnSearches++;
   const back=search({seeds:[{edge:arrive.edge,length:0,cost:0,prior:null}],stopAt:root,ban,maxLength:remaining,firstEdge:first}).final;
   if(!back)continue;const ret=chain(back);if(!ret)break;ret.shift(); // sentinel is the last outward edge
   if(!ret.length)continue;
   const closed=nodes.concat(ret.map(e=>e.to));if(closed.at(-1)!==root)continue;closed.pop();
   if(new Set(closed).size!==closed.length||arrive.length+back.length<minKm*1000)continue;
   stats.cyclesOffered++;admit(closed)
  }
 }
 return stats
}

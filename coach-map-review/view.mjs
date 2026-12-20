import {inspectBundle,DEFAULT_MAX_BUNDLE} from './legacy/banc-r19g-import-catalogue/bundle.mjs';
import {verifyPack,buildCandidateGraph} from '../coach-route-choice/legacy/package.mjs';
import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const digest=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
export const KNOWN_ARCHIVE='1efc6a1137499a3f6a1931c5fd24c4121178f7516b95ebcef08c5888bee78050';
const physical=e=>[e.from,e.to].sort((a,b)=>a-b).join(':');
class Heap{
 a=[];
 push(x){let i=this.a.length;this.a.push(x);while(i>0){const p=(i-1)>>1;if(this.a[p][0]<=x[0])break;this.a[i]=this.a[p];i=p}this.a[i]=x}
 pop(){const a=this.a,first=a[0],x=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=x[0])break;a[i]=a[j];i=j}a[i]=x}return first}
}
function adjacency(g){
 const a=new Map(),undirected=new Map();
 for(const e of g.edges){const n=distance(g.nodes.get(e.from),g.nodes.get(e.to));if(!(n>=1))continue;const edge={...e,length:n};if(!a.has(e.from))a.set(e.from,[]);a.get(e.from).push(edge);
  for(const [x,y] of [[e.from,e.to],[e.to,e.from]]){if(!undirected.has(x))undirected.set(x,new Set());undirected.get(x).add(y)}}
 return {a,undirected}
}
function largest(u){const seen=new Set(),out=[];let best=[];for(const id of u.keys()){if(seen.has(id))continue;const q=[id];seen.add(id);for(let i=0;i<q.length;i++)for(const n of u.get(q[i])??[]){if(!seen.has(n)){seen.add(n);q.push(n)}}if(q.length>best.length)best=q;out.push(q.length)}return {best,components:out.length}}
function paths(a,start,{end=null,max=10000,blocked=new Set(),avoid=new Set(),budget}){
 const dist=new Map([[start,0]]),prev=new Map(),q=new Heap();q.push([0,start]);
 while(q.a.length){const [d,id]=q.pop();if(d!==dist.get(id))continue;if(budget.remaining<=0){budget.limited=true;break}budget.remaining--;if(id===end)break;
  for(const e of a.get(id)??[]){if(blocked.has(e.to)||avoid.has(physical(e)))continue;const nd=d+e.length;if(nd>max||nd>=(dist.get(e.to)??Infinity))continue;dist.set(e.to,nd);prev.set(e.to,e);q.push([nd,e.to])}
 }
 return {dist,prev};
}
function extract(p,start,end){const out=[];let id=end;while(id!==start){const e=p.prev.get(id);if(!e||out.length>10000)return null;out.push(e);id=e.from}return out.reverse()}
export function findLoops(graph,{minKm=5,maxKm=20,maxExpansions=120000}={}){
 ck(graph?.routingAuthorized===false&&graph.routeGuidanceActive===false&&Number.isFinite(minKm)&&Number.isFinite(maxKm)&&minKm>0&&maxKm>minKm&&maxKm<=100&&Number.isSafeInteger(maxExpansions)&&maxExpansions>0&&maxExpansions<=120000,'PARAMETRES');
 const {a,undirected}=adjacency(graph),{best,components}=largest(undirected),budget={remaining:maxExpansions,limited:false},found=[],seen=new Set();let trials=0;
 const origins=best.filter(n=>(a.get(n)?.length??0)>=1).sort((x,y)=>(a.get(y)?.length??0)-(a.get(x)?.length??0)||x-y).slice(0,5);
 for(const origin of origins){
  const outward=paths(a,origin,{max:maxKm*1000*.65,budget});
  const targets=[...outward.dist].filter(([id,d])=>id!==origin&&d>=minKm*1000*.35&&d<=maxKm*1000*.65).sort((x,y)=>Math.abs(x[1]-(minKm+maxKm)*250)-Math.abs(y[1]-(minKm+maxKm)*250));
  // Try deterministic, spaced candidates in the distance-ordered inventory.
  const picks=targets.filter((_,i)=>i%Math.max(1,Math.floor(targets.length/12))===0).slice(0,12);
  for(const [id,d] of picks){
   if(budget.limited||found.length>=3)break;trials++;
   const first=extract(outward,origin,id);if(!first?.length)continue;
   const avoid=new Set(first.map(physical)),blocked=new Set(first.slice(0,-1).map(e=>e.to));
   const back=paths(a,id,{end:origin,max:maxKm*1000-d,avoid,blocked,budget}),second=extract(back,id,origin);if(!second?.length)continue;
   const all=[...first,...second],len=all.reduce((s,e)=>s+e.length,0),nodes=new Set(all.map(e=>e.from)),pairs=new Set(all.map(physical));
   if(len<minKm*1000||len>maxKm*1000||all.length<3||nodes.size!==all.length||pairs.size!==all.length||all[0].from!==origin||all.at(-1).to!==origin||all.some((e,i)=>i>0&&all[i-1].to!==e.from))continue;
   const key=[...pairs].sort().join('|');if(seen.has(key))continue;seen.add(key);
   // All choices from one test origin only; no personal departure or navigation.
   found.push({distanceKm:len/1000,edges:all.length,elevationGain:all.every(e=>e.elevationGain!==null)?all.reduce((s,e)=>s+e.elevationGain,0):null});
  }
  if(found.length||budget.limited)break;
 }
 return {loops:found,components,largestComponent:best.length,expanded:maxExpansions-budget.remaining,trials,limited:budget.limited,exhaustive:false,routingAuthorized:false};
}
export async function inspect(raw,now,{fixture=false,onProgress=()=>{}}={}){
 ck(raw instanceof ArrayBuffer&&raw.byteLength>0&&raw.byteLength<=DEFAULT_MAX_BUNDLE&&Number.isFinite(now),'ARCHIVE');const hash=await digest(raw),v=await inspectBundle(raw,{onProgress}),bodies=[];
 for(const r of v.records)bodies.push((await verifyPack(r.raw)).body);
 const g=buildCandidateGraph(bodies),s=v.summary;ck(s.directedEdges===g.edges.length,'GRAPHE');const date=Date.parse(s.snapshot);ck(Number.isFinite(date)&&date<=now,'DATE');
 const pinned=hash===KNOWN_ARCHIVE;ck(!fixture||s.dataset==='fixture','FIXTURE');
 const demo=findLoops(g,fixture?{minKm:.5,maxKm:4}:{}),short=fixture?null:findLoops(g,{minKm:.5,maxKm:4});return {fixture,knownArchive:pinned,packages:s.packages,snapshot:s.snapshot,ageDays:Math.floor((now-date)/86400000),activeNodes:s.activeNodes,retainedWays:s.retainedWays,directedEdges:s.directedEdges,knownElevationEdges:s.knownElevationEdges,...demo,shortLoops:short?.loops??[],shortSearchLimited:short?.limited??false,sourceIntegrityVerified:true,sourceAuthenticityProven:false,networkCompletenessProven:false,freshnessCheckedOnline:false,activationAuthorized:false,routeGuidanceActive:false,networkUsed:false};
}

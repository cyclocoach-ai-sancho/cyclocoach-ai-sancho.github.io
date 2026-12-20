import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {analyze as cycles} from '../coach-map-departure-r27p2/cycle-catalog-v1.mjs';
import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
export const policy=Object.freeze({cell:25,tolerance:8,step:12,maxGap:250,maxSamples:40000,maxWork:2000000,maxCandidates:24,maxGridEntries:1000000});
const key=(a,b)=>a<b?a+':'+b:b+':'+a,cell=(x,y)=>x+','+y,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=p=>forward(p.lat,p.lon);
function project(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/l)):0;return {t,gap:Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)}}
function gridRange(a,b,pad=0){const s=policy.cell;return [Math.floor((Math.min(a[0],b[0])-pad)/s),Math.floor((Math.min(a[1],b[1])-pad)/s),Math.floor((Math.max(a[0],b[0])+pad)/s),Math.floor((Math.max(a[1],b[1])+pad)/s)]}
export function buildIndex(graph){
 ck(graph?.routingAuthorized===false&&graph.routeGuidanceActive===false&&graph.nodes instanceof Map,'GRAPHE');
 const physical=new Map(),edges=[],adj=new Map(),grid=new Map(),xy=new Map();
 for(const e of graph.edges){let a,b;try{a=xy.get(e.from)??point(graph.nodes.get(e.from));b=xy.get(e.to)??point(graph.nodes.get(e.to))}catch{continue}
  xy.set(e.from,a);xy.set(e.to,b);const len=dist(a,b);if(!(len>=1))continue;const k=key(e.from,e.to);if(!physical.has(k))physical.set(k,new Map());
  const m=physical.get(k),old=m.get(e.from);if(old&&old.wayId!==e.wayId)m.ambiguous=true;else m.set(e.from,{...e,a,b,len});
 }
 let entries=0;
 for(const [k,m] of physical){if(m.ambiguous)continue;for(const e of m.values()){
  e.id=edges.length;e.physical=k;edges.push(e);if(!adj.has(e.from))adj.set(e.from,[]);adj.get(e.from).push(e);
  const [x0,y0,x1,y1]=gridRange(e.a,e.b,policy.tolerance);ck((x1-x0+1)*(y1-y0+1)+entries<=policy.maxGridEntries,'INDEX-LIMITE');
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=cell(x,y);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e);entries++}
 }}
 return {graph,xy,edges,adj,grid,networkCompletenessProven:false};
}
function sampleTrace(item,budget){
 ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&item.segments[0].length>=2&&item.segments[0].length<=100000,'TRACE');
 const pts=item.segments[0];ck(pts.every(p=>finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180),'COORDONNEES');
 const result=[];let total=0,last=null;
 function add(p,u){ck(budget.samples<policy.maxSamples,'SAMPLES-LIMITE');budget.samples++;result.push({p,u})}
 for(let i=1;i<pts.length;i++){const a=point(pts[i-1]),b=point(pts[i]),d=dist(a,b);ck(d<=policy.maxGap,'LACUNE');if(d<.001)continue;
  const u=[(b[0]-a[0])/d,(b[1]-a[1])/d],n=Math.ceil(d/policy.step);if(!result.length)add(a,u);
  for(let j=0;j<n;j++){const f=(j+.5)/n;add([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])],u)}
  total+=d;last={p:b,u};
 }
 if(last)add(last.p,last.u);ck(total>=1000&&result.length>=2,'DISTANCE');return {samples:result,total};
}
const tick=b=>{if(b.work>=policy.maxWork)throw Error('CALCUL-LIMITE');b.work++};
function candidates(index,s,budget){
 const p=s.p,es=index.grid.get(cell(Math.floor(p[0]/policy.cell),Math.floor(p[1]/policy.cell)))??[],out=[];
 for(const e of es){tick(budget);const z=project(p,e.a,e.b);if(z.gap>policy.tolerance)continue;
  const dot=(s.u[0]*(e.b[0]-e.a[0])+s.u[1]*(e.b[1]-e.a[1]))/e.len;if(dot<Math.cos(Math.PI/4))continue;
  out.push({e,t:z.t,gap:z.gap});if(out.length>policy.maxCandidates)throw Error('AMBIGUITE-LIMITE');
 }
 return out;
}
function connected(index,a,b,p,q,budget){
 tick(budget);const gap=dist(p,q),limit=gap+2*policy.tolerance+3;
 if(a.e.id===b.e.id&&b.t>=a.t-1/a.e.len&&(b.t-a.t)*a.e.len<=limit)return true;
 const initial=(1-a.t)*a.e.len,final=b.t*b.e.len;if(initial+final>limit)return false;
 const near=x=>project(x,p,q).gap<=policy.tolerance+1;
 if(!near(a.e.b)||!near(b.e.a))return false;
 // Short directed connection within the sample corridor, not an unrestricted route search.
 const todo=[[a.e.to,initial]],best=new Map(todo);
 for(let i=0;i<todo.length;i++){tick(budget);const [id,d]=todo[i];if(d!==best.get(id))continue;if(id===b.e.from&&d+final<=limit)return true;
  for(const e of index.adj.get(id)??[]){tick(budget);if(e.physical===a.e.physical||e.physical===b.e.physical||!near(e.b))continue;const nd=d+e.len;if(nd+final>limit||nd>=(best.get(e.to)??Infinity))continue;best.set(e.to,nd);todo.push([e.to,nd])}
 }
 return false;
}
export function match(index,item,budget={work:0,samples:0}){
 const base={samples:0,nearby:0,ambiguous:0,continuous:false,roadIdentityProven:false,roadValidated:false,navigationAuthorized:false,activationAuthorized:false};
 let samples,total,nearby=0,ambiguous=0,states=[],complete=true,transitions=0,processed=0;
 try{({samples,total}=sampleTrace(item,budget));
  for(let i=0;i<samples.length;i++){
   const s=samples[i],cs=candidates(index,s,budget);processed++;if(cs.length)nearby++;if(new Set(cs.map(x=>x.e.physical)).size>1)ambiguous++;
   if(i===0){states=cs;if(!states.length)complete=false;continue}
   const linked=cs.filter(c=>states.some(p=>connected(index,p,c,samples[i-1].p,s.p,budget)));
   if(linked.length){states=linked;transitions++}else{states=cs;complete=false}
  }
 }catch(e){const reason=['TRACE','COORDONNEES','LACUNE','DISTANCE','SAMPLES-LIMITE','CALCUL-LIMITE','AMBIGUITE-LIMITE'].includes(e.message)?e.message:'HORS-PROJECTION';return {...base,samples:samples?.length??0,nearby,ambiguous,processed,reason,limited:reason.endsWith('LIMITE')}}
 return {...base,samples:samples.length,processed,nearby,ambiguous,transitions,distanceKm:total/1000,continuous:complete&&states.length>0,reason:complete&&states.length?'CORRESPONDANCE-CONTINUE':'CORRESPONDANCE-INCOMPLETE',limited:false};
}
export function generated(index,{minKm=5,maxKm=100}={}){
 let best=null;cycles(index.graph,{minKm,maxKm,onCycle:c=>{if(c.distanceKm>=minKm&&c.distanceKm<=maxKm&&(!best||c.distanceKm>best.distanceKm))best=c}});
 if(!best)return null;
 const n=best.nodes,pts=[];let graphKm=0;for(let i=0;i<n.length;i++){const from=n[i],to=n[(i+1)%n.length],es=(index.adj.get(from)??[]).filter(e=>e.to===to);ck(es.length===1,'ARC');const a=index.graph.nodes.get(from),b=index.graph.nodes.get(to),d=distance(a,b),steps=Math.ceil(d/100);
  graphKm+=d/1000;for(let j=0;j<steps;j++){const f=j/steps;pts.push({lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,ele:null})}
 }pts.push({...pts[0]});ck(Math.abs(graphKm-best.distanceKm)<1e-8,'DISTANCE');return {item:{type:'trace',segments:[pts]},graphKm,arcs:n.length,exactGraphChain:true};
}
export function diagnostic(graph,options={}){
 const index=buildIndex(graph),route=generated(index,options);
 if(!route)return {passed:false,indexEdges:index.edges.length,generated:null,outside:null,activationAuthorized:false};
 const result=match(index,route.item),outside=match(index,{type:'trace',segments:[Array.from({length:25},(_,i)=>({lat:45+i*.001,lon:5,ele:null}))]});
 return {passed:result.continuous===true&&outside.continuous===false&&outside.nearby===0,indexEdges:index.edges.length,generated:{...result,graphKm:route.graphKm,arcs:route.arcs,exactGraphChain:route.exactGraphChain},outside,activationAuthorized:false};
}

export function reviewLot(graph,items){
 ck(Array.isArray(items)&&items.length>=1&&items.length<=12,'LOT');
 let count=0;const ids=new Set();for(const e of items){ck(typeof e.id==='string'&&!ids.has(e.id),'IDENTITE');ids.add(e.id);count+=(e.item?.segments??[]).reduce((s,a)=>s+(Array.isArray(a)?a.length:0),0);ck(count<=200000,'BUDGET')}
 const index=buildIndex(graph),budget={samples:0,work:0},rows=items.map(e=>({id:e.id,...match(index,e.item,budget)}));
 return {rows,continuous:rows.filter(r=>r.continuous).length,samples:budget.samples,work:budget.work,roadValidated:false,navigationAuthorized:false,activationAuthorized:false};
}

// Aggregate-only bounded search on a non-active candidate graph.
// No raw geometry, road identifiers, actual GPS departures, or route authorization in output.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {surfaceCategory,generateSurfacePreferredLoopsV4,rankSurfaceCandidatesV4,newExclusionLedger,applyPersonalExclusions,previewRouteSurfaceV4} from './surface-preference-v1.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {surfaceWarning} from './surface-warning-v1.mjs';
const caps=Object.freeze([0,10,25,50,100]),bands=Object.freeze([[50,75],[75,100],[100,125],[125,150]].map(Object.freeze));
const ck=(b,m)=>{if(!b)throw Error(m)};
const flags=()=>({exhaustive:false,actualDepartureKnown:false,fieldSurfaceProven:false,networkCompletenessProven:false,navigationAuthorized:false,activationAuthorized:false});
const pair=(a,b)=>Math.min(a,b)+':'+Math.max(a,b);
const physical=e=>e.wayId+':'+pair(e.from,e.to);
const cycleKey=r=>r.edges.map(physical).sort().join('|');
function graphCheck(g){ck(g?.profile==='road-exclusion-v4'&&g.nodes instanceof Map&&Array.isArray(g.edges)&&g.routingAuthorized===false&&g.navigationAuthorized===false&&g.activationAuthorized===false,'GRAPH')}
function uniqueLinks(g){
 graphCheck(g);const links=new Map();
 for(const e of g.edges){
  const a=Math.min(e.from,e.to),b=Math.max(e.from,e.to),id=pair(a,b),category=surfaceCategory(e),lengthM=metres(g.nodes.get(a),g.nodes.get(b));
  ck(Number.isFinite(lengthM)&&lengthM>0,'EDGE-LENGTH');
  const old=links.get(id);if(old){if(old.wayId!==e.wayId)old.ambiguous=true;else ck(category===old.category&&Math.abs(lengthM-old.lengthM)<1e-6,'EDGE-DIVERGENCE');if(old.dirs.has(e.from))old.ambiguous=true;old.dirs.add(e.from)}
  else links.set(id,{a,b,wayId:e.wayId,category,lengthM,ambiguous:false,dirs:new Set([e.from])})
 }
 return [...links.values()].filter(x=>!x.ambiguous);
}
// Every simple undirected cycle belongs to one vertex-biconnected block. Sum of
// the block's unique edge lengths is an optimistic upper bound, not a route.
// One-way directions, turns and topology inside a block can only reduce feasibility.
function blockLengths(links){
 const adj=new Map();for(const e of links)for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){const q=adj.get(a)??[];q.push({b,e});adj.set(a,q)}
 let time=0;const disc=new Map(),low=new Map(),stack=[],blocks=[];
 for(const root of adj.keys()){
  if(disc.has(root))continue;disc.set(root,++time);low.set(root,time);const frames=[{a:root,parent:null,i:0,e:null}];
  while(frames.length){
   const f=frames.at(-1),ns=adj.get(f.a);
   if(f.i<ns.length){const {b,e}=ns[f.i++];if(e===f.e)continue;
    if(!disc.has(b)){stack.push(e);disc.set(b,++time);low.set(b,time);frames.push({a:b,parent:f.a,i:0,e})}
    else if(disc.get(b)<disc.get(f.a)){stack.push(e);low.set(f.a,Math.min(low.get(f.a),disc.get(b)))}
   }else{
    frames.pop();if(f.parent===null)continue;low.set(f.parent,Math.min(low.get(f.parent),low.get(f.a)));
    if(low.get(f.a)>=disc.get(f.parent)){let e,len=0,reported=0,count=0;
     do{e=stack.pop();ck(e,'BLOCK-STACK');len+=e.lengthM;if(e.category!=='UNREPORTED')reported+=e.lengthM;count++}while(e!==f.e);
     if(count>=3)blocks.push({edges:count,km:len/1000,reportedKm:reported/1000});
    }
   }
  }
  ck(stack.length===0,'BLOCK-STACK-ROOT');
 }
 return blocks;
}
export function surfaceCycleBounds(graph){
 const links=uniqueLinks(graph),all=blockLengths(links),reported=blockLengths(links.filter(e=>e.category!=='UNREPORTED')),hard=blockLengths(links.filter(e=>e.category==='DECLARED-HARD'));
 const max=(rows,f=x=>x.km)=>rows.reduce((n,r)=>Math.max(n,f(r)),0);
 const maxAll=max(all),maxReported=max(reported),byCap={};
 for(const cap of caps)byCap[cap]=cap===0?maxReported:max(all,b=>Math.min(b.km,cap===100?Infinity:b.reportedKm/(1-cap/100)));
 return {interpretation:'optimistic-upper-bound-simple-cycle-only',fullCycleBlocks:all.length,reportedCycleBlocks:reported.length,declaredHardCycleBlocks:hard.length,maxFullBlockKm:maxAll,maxReportedBlockKm:maxReported,maxDeclaredHardBlockKm:max(hard),upperBoundKmByCap:byCap,actualCycleLengthProven:false,...flags()};
}
const bandOf=km=>km>=50&&km<=150?Math.min(3,Math.floor((km-50)/25)):-1;
export function summarizeSurfacePool(graph,routes,{targetKm}){
 graphCheck(graph);ck(Array.isArray(routes)&&routes.length<=200&&Number.isFinite(targetKm)&&targetKm>0,'POOL');
 const unique=new Map();for(const r of routes){ck((r.accessEdgeCountEachWay??0)===0,'SIMPLE-CYCLE');const key=cycleKey(r);if(!unique.has(key))unique.set(key,r)}
 const pool=[...unique.values()],previews=pool.map(r=>previewRouteSurfaceV4(graph,r)),byCap={};let previous=0;
 for(const cap of caps){
  const v=rankSurfaceCandidatesV4(graph,pool,{targetKm,limit:20,maxOverlap:1,maxUnreportedPercent:cap});
  const eligible=v.counts['ELIGIBLE-FOR-REVIEW']??0,refused=v.counts['UNREPORTED-LIMIT-EXCEEDED']??0;
  const eligiblePreviews=previews.filter(p=>p.unreportedPercent<=cap+1e-9);
  ck(eligible===eligiblePreviews.length&&eligible+refused===pool.length&&eligible>=previous&&v.candidates.length===Math.min(20,eligible),'CAP-CONSISTENCY');
  previous=eligible;
  byCap[cap]={eligible,refused,displayed:v.candidates.length,minUnreportedPercent:eligible?Math.min(...eligiblePreviews.map(x=>x.unreportedPercent)):null,maxUnreportedPercent:eligible?Math.max(...eligiblePreviews.map(x=>x.unreportedPercent)):null};
 }
 return {pool:pool.length,byCap,minDistanceKm:pool.length?Math.min(...previews.map(x=>x.distanceKm)):null,maxDistanceKm:pool.length?Math.max(...previews.map(x=>x.distanceKm)):null,minUnreportedPercent:pool.length?Math.min(...previews.map(x=>x.unreportedPercent)):null,maxUnreportedPercent:pool.length?Math.max(...previews.map(x=>x.unreportedPercent)):null,advisoryWarningCount:previews.filter(p=>surfaceWarning(p).visible).length,...flags()};
}
function sampleRoots(graph){
 // Deterministic map-only sample, not the cyclist's location or suggested departures.
 const adj=new Map();for(const e of graph.edges)for(const [a,b] of [[e.from,e.to],[e.to,e.from]]){let ns=adj.get(a)??new Set();ns.add(b);adj.set(a,ns)}
 let largest=[];const seen=new Set();for(const a of adj.keys()){if(seen.has(a))continue;const q=[a];seen.add(a);
  for(let i=0;i<q.length;i++)for(const b of adj.get(q[i]))if(!seen.has(b)){seen.add(b);q.push(b)}
  if(q.length>largest.length)largest=q;
 }
 const junctions=largest.filter(a=>adj.get(a).size>=3).map(a=>graph.nodes.get(a));
 if(!junctions.length)return [];
 const sorted=k=>junctions.slice().sort((a,b)=>a[k]-b[k]||a.id-b.id),lat=sorted('lat'),lon=sorted('lon');
 const pick=(a,f)=>a[Math.floor(a.length*f)].id;
 return [...new Set([pick(lat,.1),pick(lat,.9),pick(lon,.1),pick(lon,.9),pick(lat,.5)])];
}
export function auditLongSurfaces(graph,{maxWorkPerPass=12000000,rootMaxWork=12000000,onProgress=()=>{}}={}){
 graphCheck(graph);ck(Number.isSafeInteger(maxWorkPerPass)&&maxWorkPerPass>0&&Number.isSafeInteger(rootMaxWork)&&rootMaxWork>0,'WORK');
 const bounds=surfaceCycleBounds(graph),base=[],supplement=Array.from({length:bands.length},()=>[]),rootSearch=[];
 for(const [i,[minKm,maxKm]] of bands.entries()){
  const targetKm=(minKm+maxKm)/2,r=generateSurfacePreferredLoopsV4(graph,{minKm,maxKm,targetKm,limit:20,maxOverlap:1,maxWorkPerPass,rootWaypoints:false});
  const pool=r.candidates.filter(c=>bandOf(c.distanceKm)===i),summary=summarizeSurfacePool(graph,pool,{targetKm});
  base.push({minKm,maxKm,targetKm,pool,summary,passes:r.passes});onProgress({phase:'unrooted',minKm,maxKm,pool:summary.pool});
 }
 // The original unrooted search is preserved. Complement it with at most five
 // map-only roots for 100–150 km, independently of cap and initial results.
 const overlay=applyPersonalExclusions(graph,newExclusionLedger(graph)),roots=sampleRoots(overlay);
 for(const [i,root] of roots.entries()){
  const r=generateLoopsV4(overlay,{root,minKm:100,maxKm:150,targetKm:125,limit:20,maxOverlap:1,maxWork:rootMaxWork,rootWaypoints:true});
  for(const c of r.candidates){const band=bandOf(c.distanceKm);ck(band===2||band===3,'LONG-ROOT-BAND');supplement[band].push(c)}
  const s=r.summary;rootSearch.push({ordinal:i+1,candidates:r.candidates.length,checked:s.checked,qualified:s.qualified,work:s.work,limited:s.limited,waypointSearch:s.waypointSearch});onProgress({phase:'rooted',ordinal:i+1,candidates:r.candidates.length});
 }
 const rows=base.map((r,i)=>{
  const extra=summarizeSurfacePool(graph,supplement[i],{targetKm:r.targetKm});
  const combined=summarizeSurfacePool(graph,[...r.pool,...supplement[i]],{targetKm:r.targetKm});
  return {rangeKm:[r.minKm,r.maxKm],targetKm:r.targetKm,unrooted:r.summary,unrootedPasses:r.passes,rootedSupplement:extra,combined};
 });
 return {schema:'R32G-long-surface-audit-v1',bands:'50–<75, 75–<100, 100–<125, 125–150 km',caps:[...caps],graphDirectedEdges:graph.edges.length,search:{maxWorkPerPass,rootMaxWork,unrootedShortlistLimit:20,rootedShortlistLimit:20,rootSelection:'largest undirected component; degree ≥3; latitude 10/90/50th and longitude 10/90th percentile; maximum five roots',rootSearch,actualCyclistDepartureUsed:false,rankingLimitPerCap:20},bounds,rows,defaultCapChanged:false,...flags()};
}

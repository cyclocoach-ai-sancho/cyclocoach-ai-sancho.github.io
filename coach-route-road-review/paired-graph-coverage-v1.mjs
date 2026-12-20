// R31A: paired, passive comparison of two candidate graphs from one exact source.
// Graph-only proximity is not proof of road identity or a permission to navigate.
// Keep the full-route denominator and the common map footprint distinct.
import {projectSourceWay,buildHistoryIndex,prepareTimedPair,historyPolicy} from './historical-practicability-v1.mjs';
import {buildSourceRoadGraph} from '../coach-route-choice/policy-v4/source-graph-v4.mjs';
import {PROFILE as V3} from '../coach-route-choice/legacy/policy.mjs';
import {PROFILE as V4} from '../coach-route-choice/policy-v4/road-policy-v4.mjs';
const P=historyPolicy,cos=Math.cos(P.maxHeadingDeg*Math.PI/180);
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,active=s=>!s?.aborted;
const edgeKey=(w,a,b)=>a+':'+b+':'+w;
const guard=()=>({roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,transitionProven:false,networkCompletenessProven:false,automaticInclusionAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
export const STATUSES=Object.freeze(['UNIQUE-CANDIDATE-CHAIN','AMBIGUOUS','DIRECTION-UNAVAILABLE','HEADING-UNCERTAIN','NO-GRAPH-CANDIDATE','OUTSIDE-COMMON-PACKS']);
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
function gap(p,e){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.len*e.len)));return Math.hypot(p[0]-e.a[0]-t*dx,p[1]-e.a[1]-t*dy)}
// Distinct OSM ways never collapse into a single chain merely due to proximity.
// Same-way adjacent segments count as a chain only if physically connected by
// their node IDs, no branching or repeated physical edge; loops are ambiguous.
function chain(matches){
 if(matches.length<1||matches.length>256||matches.some(e=>e.conflict)||new Set(matches.map(e=>e.wayId)).size!==1)return false;
 const seen=new Set(),adj=new Map();for(const e of matches){const k=[e.fromId,e.toId].sort((a,b)=>a-b).join(':');if(seen.has(k))return false;seen.add(k);for(const [a,b] of [[e.fromId,e.toId],[e.toId,e.fromId]]){const l=adj.get(a)??[];l.push(b);adj.set(a,l)}}
 if([...adj.values()].some(a=>a.length>2)||adj.size!==matches.length+1)return false;
 const visited=new Set(),stack=[adj.keys().next().value];while(stack.length){const a=stack.pop();if(visited.has(a))continue;visited.add(a);stack.push(...adj.get(a))}
 return visited.size===adj.size;
}
function status(near,profile){
 const available=near.filter(({e})=>e[profile]!==0);
 if(!available.length)return 'NO-GRAPH-CANDIDATE';
 const aligned=available.filter(({dot})=>Math.abs(dot)>=cos);
 if(!aligned.length)return 'HEADING-UNCERTAIN';
 const allowed=aligned.filter(({e,dot})=>dot>0?e[profile]&1:e[profile]&2);
 if(!allowed.length)return 'DIRECTION-UNAVAILABLE';
 // Do not turn a conflicted row into an apparently unique road.
 if(aligned.some(({e})=>e.conflict)||!chain(allowed.map(({e})=>e)))return 'AMBIGUOUS';
 return 'UNIQUE-CANDIDATE-CHAIN';
}
export function compareGraphSample(index,sample){
 const {a,b}=sample;ck(pt(a)&&pt(b)&&index?.grid instanceof Map,'SAMPLE');
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);ck(len>0&&len<=P.maxStepM+1e-6,'SAMPLE-LENGTH');
 const p=[(a[0]+b[0])/2,(a[1]+b[1])/2],ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len;
 const rows=index.grid.get(Math.floor(p[0]/P.cellM)+','+Math.floor(p[1]/P.cellM))??[],near=[];
 for(const e of rows){if(gap(p,e)>P.toleranceM)continue;const dot=(ux*(e.b[0]-e.a[0])+uy*(e.b[1]-e.a[1]))/e.len;near.push({e,dot})}
 return {v3:status(near,'v3'),v4:status(near,'v4'),lengthM:len,...guard()};
}
export function createPairedGraphCoverage(source,{signal,maxIndexEntries=2500000}={}){
 ck(active(signal),'INTERRUPTED');
 const v3=buildSourceRoadGraph(source,{profile:V3}),v4=buildSourceRoadGraph(source,{profile:V4});
 const graphSets=[v3,v4].map(g=>new Set(g.edges.map(e=>edgeKey(e.wayId,e.from,e.to))));
 const unindexed=graphSets.map(s=>new Set(s));const rows=[];
 for(const w of source.ways)for(let i=1;i<w.nodes.length;i++){
  ck(active(signal),'INTERRUPTED');const a=w.nodes[i-1],b=w.nodes[i],p=v3.nodes.get(a),q=v3.nodes.get(b);if(!p||!q)continue;
  const rec=[...projectSourceWay({properties:{osm_id:w.id,all_tags:w.tags},geometry:{type:'LineString',coordinates:[[p.lon,p.lat],[q.lon,q.lat]]}},source.dataset)][0];if(!rec)continue;
  const f=edgeKey(w.id,a,b),r=edgeKey(w.id,b,a),m=graphSets.map((s,j)=>{if(s.has(f))unindexed[j].delete(f);if(s.has(r))unindexed[j].delete(r);return (s.has(f)?1:0)|(s.has(r)?2:0)});
  // Source rows with neither graph arc remain visible in the common index, but
  // do not become graph candidates. They never authorize anything on their own.
  rows.push({...rec,fromId:a,toId:b,v3:m[0],v4:m[1]});
 }
 const index=buildHistoryIndex(rows,{maxEntries:maxIndexEntries});
 const covers=(lat,lon)=>source.boxes.some(([s,w,n,e])=>lat>=s&&lat<=n&&lon>=w&&lon<=e);
 const oldOnly=[...graphSets[0]].filter(k=>!graphSets[1].has(k)).length,newOnly=[...graphSets[1]].filter(k=>!graphSets[0].has(k)).length;
 const summary={schema:'R31A-paired-graph-coverage-v1',sameSourceRevision:true,sameMapFootprint:true,profiles:[V3,V4],mapBoxes:source.boxes.length,sourceSegments:index.segments,v3DirectedEdges:v3.edges.length,v4DirectedEdges:v4.edges.length,oldOnlyDirectedEdges:oldOnly,newOnlyDirectedEdges:newOnly,unindexedV3DirectedEdges:unindexed[0].size,unindexedV4DirectedEdges:unindexed[1].size,...guard()};
 function inspectRide(segments,{signal}={}){
  ck(Array.isArray(segments)&&segments.every(Array.isArray),'RIDE');const out={samples:0,sampledM:0,insideM:0,outsideM:0,unqualifiedPairM:0,unknownProjectionPairs:0,v3:Object.fromEntries(STATUSES.map(k=>[k,0])),v4:Object.fromEntries(STATUSES.map(k=>[k,0])),pairedM:Object.create(null)};
  for(const seg of segments)for(let i=1;i<seg.length;i++){
   ck(active(signal),'INTERRUPTED');const a=seg[i-1],b=seg[i],p=prepareTimedPair(a,b);
   if(p.status==='PAIR-UNQUALIFIED'){out.unqualifiedPairM+=p.lengthM;continue}if(p.status==='PROJECTION-UNKNOWN'){out.unknownProjectionPairs++;continue}if(p.status!=='SAMPLED')continue;
   out.sampledM+=p.lengthM;out.samples+=p.samples.length;
   for(const [j,s] of p.samples.entries()){
    ck(active(signal),'INTERRUPTED');const f=(j+.5)/p.samples.length,d=p.lengthM/p.samples.length,inside=covers(a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f);
    let r;if(inside){out.insideM+=d;r=compareGraphSample(index,s)}else{out.outsideM+=d;r={v3:'OUTSIDE-COMMON-PACKS',v4:'OUTSIDE-COMMON-PACKS'}}
    out.v3[r.v3]+=d;out.v4[r.v4]+=d;const k=r.v3+'|'+r.v4;out.pairedM[k]=(out.pairedM[k]??0)+d;
   }
  }
  for(const m of [out.v3,out.v4,out.pairedM])ck(Math.abs(Object.values(m).reduce((a,b)=>a+b,0)-out.sampledM)<1e-4,'DENOMINATOR');
  ck(Math.abs(out.insideM+out.outsideM-out.sampledM)<1e-4,'FOOTPRINT');
  return {...out,...guard()};
 }
 return {summary:Object.freeze(summary),inspectRide};
}

// Local audit of same-source OSM line geometry vs retained graph and historical traces.
// No map matching proof, no relaxation of the surface policy, no routing authorization.
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {segmentCovered} from '../coach-route-choice/legacy/package.mjs';
import {qualify,nodeSafe} from '../coach-route-choice/legacy/policy.mjs';
import {policy} from './view.mjs';
const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180&&!(p.lat===0&&p.lon===0);
const pt=p=>forward(p.lat,p.lon),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),ck=(b,m)=>{if(!b)throw Error(m)};
const roads=new Set(['residential','tertiary','secondary','primary','unclassified','living_street','service','cycleway','path','track']);
const coord=p=>[p.lat.toFixed(7),p.lon.toFixed(7)].join(',');
const key=(id,a,b)=>id+':'+[coord(a),coord(b)].sort().join(':');
const add=(r,k,v)=>{r[k]=(r[k]??0)+v};
const inside=(p,b)=>p.lat>=b[0]&&p.lat<=b[2]&&p.lon>=b[1]&&p.lon<=b[3];
// Clip each segment to union of catalog boxes, without double counting overlaps.
export function fractionInBoxes(a,b,boxes){
 const intervals=[];
 for(const q of boxes){let lo=0,hi=1;for(const [x,y,mn,mx] of [[a.lat,b.lat,q[0],q[2]],[a.lon,b.lon,q[1],q[3]]]){const d=y-x;if(!d){if(x<mn||x>mx){lo=1;hi=0;break}}else{const u=(mn-x)/d,v=(mx-x)/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))}}if(hi>lo)intervals.push([lo,hi])}
 intervals.sort((a,b)=>a[0]-b[0]);let end=0,total=0;for(const [a,b] of intervals){if(b>end){total+=b-Math.max(a,end);end=b}}return total;
}
function indexAdd(grid,e,budget){const s=policy.cell,pad=policy.tolerance;const x0=Math.floor((Math.min(e.a[0],e.b[0])-pad)/s),x1=Math.floor((Math.max(e.a[0],e.b[0])+pad)/s),y0=Math.floor((Math.min(e.a[1],e.b[1])-pad)/s),y1=Math.floor((Math.max(e.a[1],e.b[1])+pad)/s);ck((x1-x0+1)*(y1-y0+1)+budget.n<=2500000,'INDEX-LIMITE');for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e);budget.n++}}
export function packExclusions(packs){
 const elements=new Map(),boxes=packs.map(p=>p.bbox);
 for(const p of packs)for(const e of p.elements){const k=e.type+':'+e.id;if(!elements.has(k))elements.set(k,e)}
 const nodes=new Map(),ways=new Map(),restricted=new Set();
 for(const e of elements.values()){if(e.type==='node')nodes.set(e.id,e);else if(e.type==='way')ways.set(e.id,e);else if(e.tags?.type?.startsWith('restriction')||Object.keys(e.tags??{}).some(k=>k.startsWith('restriction')))for(const m of e.members){ck(m.type!=='relation','RESTRICTION-IMBRIQUEE');if(m.type==='way')restricted.add(m.ref)}}
 const rejected=new Map();
 for(const w of ways.values()){const [reason,direction]=qualify(w.tags);for(let i=1;i<w.nodes.length;i++){const a=nodes.get(w.nodes[i-1]),b=nodes.get(w.nodes[i]);if(!a||!b)continue;const why=!direction?'pack-tag:'+reason:restricted.has(w.id)?'pack-restriction':!nodeSafe(a.tags)||!nodeSafe(b.tags)?'pack-node-restriction':!segmentCovered(a,b,boxes)?'pack-zone-gap':null;if(why)rejected.set(key(w.id,a,b),why)}}
 return {ways,rejected};
}
export function buildSourceAudit(features,graph,boxes,pack=null){
 ck(Array.isArray(features)&&features.length<=100000&&Array.isArray(boxes)&&boxes.length>0&&boxes.length<=100&&boxes.every(b=>b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3])&&graph?.nodes instanceof Map&&graph.routingAuthorized===false,'ENTREE');
 const retained=new Set(graph.edges.map(e=>key(e.wayId,graph.nodes.get(e.from),graph.nodes.get(e.to)))),seen=new Set(),matched=new Set(),grid=new Map(),budget={n:0},lengths={},eligible={},missingReasons={},outsideRoadTypes={};let ways=0,segments=0,invalid=0;
 for(const f of features){const id=Number(f?.properties?.osm_id),tags=f?.properties?.all_tags,raw=f?.geometry?.coordinates;ck(Number.isSafeInteger(id)&&id>0&&tags&&typeof tags==='object'&&Object.values(tags).every(v=>typeof v==='string')&&f.geometry.type==='LineString'&&Array.isArray(raw)&&raw.length<=100000,'SOURCE');const [reason,direction]=qualify(tags);ways++;
  for(let i=1;i<raw.length;i++){const a={lat:raw[i-1][1],lon:raw[i-1][0]},b={lat:raw[i][1],lon:raw[i][0]};if(!valid(a)||!valid(b)){invalid++;continue}const k=key(id,a,b);if(seen.has(k))continue;seen.add(k);const x=pt(a),y=pt(b),len=dist(x,y);if(len<.001)continue;ck(++segments<=500000,'SEGMENTS');const fraction=fractionInBoxes(a,b,boxes),metres=len*fraction,retainedSegment=retained.has(k);
   if(retainedSegment)matched.add(k);
   const missingReason=retainedSegment?null:!pack?'eligible-tag-not-retained':!pack.ways.has(id)?'eligible-not-in-pack':pack.rejected.get(k)??'pack-segment-unexplained';
   if(metres>0){if(roads.has(tags.highway)){add(lengths,reason,metres);if(direction){add(eligible,retainedSegment?'retained':'notRetained',metres);if(!retainedSegment)add(missingReasons,missingReason,metres)}}else add(outsideRoadTypes,reason,metres)}
   indexAdd(grid,{id,a:x,b:y,len,reason,direction,retainedSegment,missingReason},budget);
  }
 }
 return {grid,summary:{ways,segments,invalid,retainedPhysical:retained.size,retainedSourceMatched:matched.size,lengths,eligible,missingReasons,outsideRoadTypes,networkCompletenessProven:false,filterReasonProven:false,activationAuthorized:false}};
}
function closeEdges(grid,p,u,{directed=false}={}){const near=grid.get(Math.floor(p[0]/policy.cell)+','+Math.floor(p[1]/policy.cell))??[],out=[];for(const e of near){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.len*e.len))),gap=dist(p,[e.a[0]+t*dx,e.a[1]+t*dy]);if(gap>policy.tolerance)continue;const dot=(u[0]*dx+u[1]*dy)/e.len;if(directed?dot>=Math.cos(Math.PI/4):Math.abs(dot)>=Math.cos(Math.PI/4))out.push({e,dot})}return out}
export function traceSourceAudit(source,retained,segments,boxes){
 const lengths={};let total=0,gap=0,invalid=0,points=0,samples=0;
 for(const seg of segments){ck(Array.isArray(seg),'TRACE');points+=seg.length;ck(points<=100000,'POINTS');for(let i=1;i<seg.length;i++){const a=seg[i-1],b=seg[i];if(!valid(a)||!valid(b)){invalid++;continue}let x,y;try{x=pt(a);y=pt(b)}catch{invalid++;continue}const d=dist(x,y);if(d>policy.maxGap){gap+=d;continue}if(d<.001)continue;const n=Math.ceil(d/policy.step),u=[(y[0]-x[0])/d,(y[1]-x[1])/d];total+=d;
 for(let j=0;j<n;j++){ck(++samples<=200000,'BUDGET');const f=(j+.5)/n,p={lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f},xy=[x[0]+(y[0]-x[0])*f,x[1]+(y[1]-x[1])*f];let reason;
  if(!boxes.some(b=>inside(p,b)))reason='outside';
  else{const r=closeEdges(retained.grid,xy,u,{directed:true});if(r.length)reason=new Set(r.map(x=>x.e.physical)).size>1?'retained-ambiguous':'retained-near-directed';
   else{const candidates=closeEdges(source.grid,xy,u),ids=new Set(candidates.map(x=>x.e.id));if(!ids.size)reason='source-axis-absent';else if(ids.size>1)reason='source-ambiguous';else{
    const reasons=new Set(candidates.map(({e,dot})=>!e.direction?'tag:'+e.reason:e.direction==='both'||(e.direction==='forward'&&dot>0)||(e.direction==='reverse'&&dot<0)?e.retainedSegment?'retained-direction-or-geometry-uncertain':e.missingReason:'source-direction-mismatch'));reason=reasons.size===1?[...reasons][0]:'source-ambiguous';
   }}
  }add(lengths,reason,d/n);
 }
 }}
 return {lengthM:total,excludedGapM:gap,invalidPairs:invalid,samples,lengths,roadIdentityProven:false,filterReasonProven:false,activationAuthorized:false};
}

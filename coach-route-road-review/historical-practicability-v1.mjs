// Historical passage evidence, never automatic inclusion or learning from absence.
// Source-only candidates are not a routable graph and do not prove access or pavement.
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {qualify} from '../coach-route-choice/legacy/policy.mjs';
export const historyPolicy=Object.freeze({tileM:10000,cellM:25,toleranceM:8,maxStepM:12,maxPairM:100,maxPairSeconds:15,maxHeadingDeg:45,minimumDays:2,minimumCoverage:.8});
const P=historyPolicy,cos=Math.cos(P.maxHeadingDeg*Math.PI/180),ck=(b,m)=>{if(!b)throw Error(m)};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),xy=p=>p[0]+','+p[1],point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const guards=()=>({roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,negativeEvidenceFromAbsence:false,automaticInclusionAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
const tile=(x,y)=>Math.floor(x/P.tileM)+','+Math.floor(y/P.tileM);
export function observationTile(a,b){ck(point(a)&&point(b),'POINT');return tile((a[0]+b[0])/2,(a[1]+b[1])/2)}
export function sourceSegmentTiles(e){
 const p=P.toleranceM,s=P.tileM,x0=Math.floor((Math.min(e.a[0],e.b[0])-p)/s),x1=Math.floor((Math.max(e.a[0],e.b[0])+p)/s),y0=Math.floor((Math.min(e.a[1],e.b[1])-p)/s),y1=Math.floor((Math.max(e.a[1],e.b[1])+p)/s),out=[];
 ck((x1-x0+1)*(y1-y0+1)<=1000,'SEGMENT-EMPRISE');for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)out.push(x+','+y);return out;
}
const rawDirection=t=>{const x=t['oneway:bicycle']??t.oneway??(t.junction==='roundabout'?'yes':'no');return ['yes','1','true'].includes(x)?'forward':x==='-1'?'reverse':x==='no'?'both':null};
export function* projectSourceWay(feature,dataset){
 const id=Number(feature?.properties?.osm_id),tags=feature?.properties?.all_tags,coords=feature?.geometry?.coordinates;
 ck(/^osm-[a-f0-9]{64}$/.test(dataset??'')&&Number.isSafeInteger(id)&&id>0&&typeof tags?.highway==='string'&&(!('highway' in feature.properties)||feature.properties.highway===tags.highway)&&Object.values(tags).every(x=>typeof x==='string')&&Array.isArray(coords)&&feature.geometry.type==='LineString','SOURCE');
 const [reason,direction]=qualify(tags),highway=tags.highway,surface=tags.surface??null,allowedDirection=direction??rawDirection(tags);
 let prev=null;for(const c of coords){let p;try{p=forward(c[1],c[0])}catch{prev=null;continue}if(prev&&dist(prev,p)>=1){
   const key=dataset+':'+id+':'+[xy(prev),xy(p)].sort().join(':');yield {key,dataset,wayId:id,a:prev,b:p,len:dist(prev,p),reason,direction,allowedDirection,highway,surface};
  }prev=p;
 }
}
export function buildHistoryIndex(segments,{maxEntries=2500000}={}){
 const edges=new Map(),grid=new Map();let count=0,dataset=null;
 for(const e of segments){ck(typeof e?.key==='string'&&point(e.a)&&point(e.b)&&Number.isSafeInteger(e.wayId)&&e.len>=1&&Math.abs(e.len-dist(e.a,e.b))<1e-6&&/^osm-[a-f0-9]{64}$/.test(e.dataset)&&typeof e.reason==='string'&&typeof e.highway==='string','SOURCE-SEGMENT');
  if(dataset===null)dataset=e.dataset;ck(e.dataset===dataset,'SOURCE-REVISION');
  const same=edges.get(e.key);if(same){if(JSON.stringify(same.original)!==JSON.stringify(e))same.conflict=true;continue}
  const seg={...e,original:e,conflict:false};edges.set(e.key,seg);
  const c=P.cellM,p=P.toleranceM,x0=Math.floor((Math.min(e.a[0],e.b[0])-p)/c),x1=Math.floor((Math.max(e.a[0],e.b[0])+p)/c),y0=Math.floor((Math.min(e.a[1],e.b[1])-p)/c),y1=Math.floor((Math.max(e.a[1],e.b[1])+p)/c);
  ck(count+(x1-x0+1)*(y1-y0+1)<=maxEntries,'INDEX-FENETRE-LIMITE');for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=x+','+y,a=grid.get(k)??[];a.push(seg);grid.set(k,a);count++}
 }
 return {grid,dataset,segments:edges.size,...guards()};
}
export function prepareTimedPair(a,b){
 let x,y;try{x=forward(a.lat,a.lon);y=forward(b.lat,b.lon)}catch{return {status:'PROJECTION-UNKNOWN',lengthM:null,samples:[]}}
 const d=dist(x,y),dt=b.time-a.time;
 if(!Number.isSafeInteger(a.time)||!Number.isSafeInteger(b.time)||dt<=0||dt>P.maxPairSeconds||d>P.maxPairM)return {status:'PAIR-UNQUALIFIED',lengthM:d,samples:[]};
 if(d<.001)return {status:'ZERO',lengthM:0,samples:[]};
 const n=Math.ceil(d/P.maxStepM),samples=[];for(let i=0;i<n;i++){const f=i/n,g=(i+1)/n;samples.push({a:[x[0]+(y[0]-x[0])*f,x[1]+(y[1]-x[1])*f],b:[x[0]+(y[0]-x[0])*g,x[1]+(y[1]-x[1])*g]})}
 return {status:'SAMPLED',lengthM:d,samples};
}
function project(p,e){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.len*e.len),fit=Math.max(0,Math.min(1,t));return {t,gap:dist(p,[e.a[0]+fit*dx,e.a[1]+fit*dy])}}
function connected(candidates){
 const parent=candidates.map((_,i)=>i),byEndpoint=new Map();function find(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 for(let i=0;i<candidates.length;i++)for(const p of [candidates[i].e.a,candidates[i].e.b]){const k=candidates[i].e.wayId+':'+xy(p),a=byEndpoint.get(k)??[];if(a.length)parent[find(i)]=find(a[0]);a.push(i);byEndpoint.set(k,a)}
 const groups=new Set(candidates.map((_,i)=>find(i)));return groups.size===1&&![...byEndpoint.values()].some(a=>a.length>2)&&candidates.length<byEndpoint.size;
}
const compatible=(d,dot)=>d==='both'||d==='forward'&&dot>0||d==='reverse'&&dot<0;
export function matchHistoricalSample(index,sample){
 const {a,b}=sample;ck(point(a)&&point(b)&&index?.grid instanceof Map,'POINT');const lengthM=dist(a,b);ck(lengthM>0&&lengthM<=P.maxStepM+1e-6,'ECHANTILLON');
 const p=[(a[0]+b[0])/2,(a[1]+b[1])/2],u=[(b[0]-a[0])/lengthM,(b[1]-a[1])/lengthM],near=index.grid.get(Math.floor(p[0]/P.cellM)+','+Math.floor(p[1]/P.cellM))??[],aligned=[];let nearCount=0;
 for(const e of near){if(project(p,e).gap>P.toleranceM)continue;nearCount++;const dot=(u[0]*(e.b[0]-e.a[0])+u[1]*(e.b[1]-e.a[1]))/e.len;if(Math.abs(dot)>=cos)aligned.push({e,dot})}
 const result=(status,extra={})=>({status,lengthM,...extra,...guards()});
 if(!aligned.length)return result(nearCount?'HEADING-UNCERTAIN':'NO-SOURCE-CANDIDATE');
 if(aligned.length>256||aligned.some(x=>x.e.conflict)||!connected(aligned))return result('AMBIGUOUS');
 const signatures=new Set(aligned.map(({e,dot})=>JSON.stringify([e.reason,e.highway,e.surface,compatible(e.allowedDirection,dot)])));
 if(signatures.size!==1)return result('AMBIGUOUS');
 const {e,dot}=aligned[0],directionCompatible=compatible(e.allowedDirection,dot),tagReason=e.reason;
 const candidateType=!directionCompatible?'EXPLICIT-OR-UNRESOLVED-DIRECTION':e.direction?'TAG-CANDIDATE':tagReason==='uncertain-noncycleway-excluded'?'UNKNOWN-ORDINARY-SURFACE':'EXCLUSION-REMAINS';
 // An exact segment observation may not cross a segment vertex. Both endpoints must
 // project onto the SAME unique aligned segment within the tolerance.
 const intervals=[];
 for(const x of aligned){const z=project(a,x.e),w=project(b,x.e);if(z.gap<=P.toleranceM&&w.gap<=P.toleranceM&&z.t>=0&&z.t<=1&&w.t>=0&&w.t<=1&&Math.abs(z.t-w.t)>1e-9)intervals.push({segmentKey:x.e.key,dataset:x.e.dataset,segmentLengthM:x.e.len,from:Math.min(z.t,w.t),to:Math.max(z.t,w.t),direction:x.dot>=0?'forward':'reverse',candidateType,tagReason,highway:e.highway,surface:e.surface})}
 return result('UNIQUE-SOURCE-CHAIN',{tagReason,highway:e.highway,surface:e.surface,candidateType,segmentObservation:intervals.length===1?intervals[0]:null});
}
function union(intervals){
 intervals.sort((a,b)=>a[0]-b[0]);const out=[];for(const a of intervals){const last=out.at(-1);if(last&&a[0]<=last[1])last[1]=Math.max(last[1],a[1]);else out.push([...a])}return out;
}
export function createHistoricalEvidence(){
 const entries=new Map();let dataset=null;
 function observe(sample,{activityKind,day}={}){
  ck(activityKind==='road'&&Number.isSafeInteger(day),'ACTIVITE-NON-QUALIFIEE');
  const o=sample?.segmentObservation;if(!o)return false;
  ck(sample.status==='UNIQUE-SOURCE-CHAIN'&&sample.roadIdentityProven===false&&sample.automaticInclusionAuthorized===false&&/^osm-[a-f0-9]{64}$/.test(o.dataset)&&typeof o.segmentKey==='string'&&o.segmentLengthM>=1&&Number.isFinite(o.from)&&Number.isFinite(o.to)&&o.from>=0&&o.to<=1&&o.to>o.from&&['forward','reverse'].includes(o.direction),'OBSERVATION');
  if(dataset===null)dataset=o.dataset;ck(o.dataset===dataset,'SOURCE-REVISION');
  const key=o.segmentKey+':'+o.direction,signature=JSON.stringify([o.segmentLengthM,o.candidateType,o.tagReason,o.highway,o.surface]),e=entries.get(key)??{signature,segmentLengthM:o.segmentLengthM,candidateType:o.candidateType,tagReason:o.tagReason,days:new Map()};
  ck(e.signature===signature,'OBSERVATION-CONFLIT');e.days.set(day,union([...(e.days.get(day)??[]),[o.from,o.to]]));entries.set(key,e);return true;
 }
 function summary(){
  const categories=Object.create(null);for(const e of entries.values()){let qualifiedDays=0;for(const intervals of e.days.values()){const coverage=intervals.reduce((n,[a,b])=>n+b-a,0);if(coverage+1e-12>=P.minimumCoverage)qualifiedDays++}
   const status=qualifiedDays<P.minimumDays?'INSUFFICIENT-INDEPENDENT-DAYS':e.candidateType==='TAG-CANDIDATE'?'REPEATED-TAG-CANDIDATE':e.candidateType==='UNKNOWN-ORDINARY-SURFACE'?'REPEATED-UNKNOWN-SURFACE-REVIEW':'REPEATED-EXCLUSION-CONFLICT';
   const k=status+'|'+e.tagReason,a=categories[k]??{directedSegments:0,metres:0};a.directedSegments++;a.metres+=e.segmentLengthM;categories[k]=a;
  }return {dataset,directedSegments:entries.size,categories,policy:P,...guards()};
 }
 return {observe,summary};
}

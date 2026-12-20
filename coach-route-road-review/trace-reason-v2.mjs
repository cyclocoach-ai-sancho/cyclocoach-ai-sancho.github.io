// A27-02 diagnostic only: conservative source-chain corroboration, length-weighted.
// Never treats a geometric/tag candidate as proof of the cyclist's actual road.
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildCandidateGraph} from '../coach-route-choice/legacy/package.mjs';
import {buildIndex,policy} from './view.mjs';
import {buildSourceAudit,packExclusions} from './source-coverage-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180&&!(p.lat===0&&p.lon===0);
const pt=p=>forward(p.lat,p.lon),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),angle=Math.cos(Math.PI/4),xyKey=p=>p[0]+','+p[1],way=(e,source)=>source?e.id:e.wayId;
const segmentKey=(e,source)=>way(e,source)+':'+[xyKey(e.a),xyKey(e.b)].sort().join(':');
const add=(m,k,n)=>{m[k]=(m[k]??0)+n};
const guards=()=>({roadIdentityProven:false,filterReasonProven:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
export function sourceEvidenceForPacks(features,packs,{originalPbfSha}={}){
 ck(/^[a-f0-9]{64}$/.test(originalPbfSha??'')&&Array.isArray(packs)&&packs.length>0&&packs.every(p=>p.dataset==='osm-'+originalPbfSha&&p.profile==='road-exclusion-v3'),'SOURCE-REVISION');
 ck(Array.isArray(features)&&features.every(f=>typeof f?.properties?.all_tags?.highway==='string'&&(!('highway' in f.properties)||f.properties.highway===f.properties.all_tags.highway)),'SOURCE-HIGHWAY');
 const graph=buildCandidateGraph(packs),boxes=packs.map(p=>p.bbox),source=buildSourceAudit(features,graph,boxes,packExclusions(packs)),retained=buildIndex(graph);
 return {source,retained,boxes,sourceDatasetBindingMatched:true,...guards()};
}
function near(grid,p,u){
 const edges=grid.get(Math.floor(p[0]/policy.cell)+','+Math.floor(p[1]/policy.cell))??[],aligned=[];let nearCount=0;
 for(const e of edges){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],len=e.len;if(!(len>0))continue;
  const t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(len*len)));
  if(distance(p,[e.a[0]+t*dx,e.a[1]+t*dy])>policy.tolerance)continue;
  nearCount++;const dot=(u[0]*dx+u[1]*dy)/len;if(Math.abs(dot)>=angle)aligned.push({e,dot});
 }
 return {nearCount,aligned};
}
// Count connected physical segment chains on the SAME OSM way. Adjacent samples at
// a segmentation vertex are not automatically multiple roads. Nonadjacent portions,
// distinct OSM ways, branching/closed groups remain ambiguous. This is not topology proof.
function groups(candidates,source){
 const segments=new Map();for(const x of candidates){const k=segmentKey(x.e,source);if(!segments.has(k))segments.set(k,{key:k,e:x.e})}
 const entries=[...segments.values()],parents=entries.map((_,i)=>i),byEndpoint=new Map();
 function find(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}return i}
 function union(i,j){const a=find(i),b=find(j);if(a!==b)parents[b]=a}
 for(let i=0;i<entries.length;i++){const {e}=entries[i];for(const end of [xyKey(e.a),xyKey(e.b)]){const k=way(e,source)+':'+end;const list=byEndpoint.get(k)??[];if(list.length)union(i,list[0]);list.push(i);byEndpoint.set(k,list)}}
 const sets=new Map();for(let i=0;i<entries.length;i++){const r=find(i),a=sets.get(r)??[];a.push(entries[i]);sets.set(r,a)}
 let branched=false;
 for(const group of sets.values()){
  // degree is based on unique undirected segments, not duplicated directed edges.
  const degrees=new Map();for(const {e} of group)for(const k of [xyKey(e.a),xyKey(e.b)])degrees.set(k,(degrees.get(k)??0)+1);
  if([...degrees.values()].some(d=>d>2)||group.length>=degrees.size)branched=true;
 }
 return {count:sets.size,branched,keys:new Set(entries.map(e=>e.key))};
}
function sourceOutcome({e,dot}){
 if(!e.direction)return 'tag:'+e.reason;
 if(!(e.direction==='both'||e.direction==='forward'&&dot>0||e.direction==='reverse'&&dot<0))return 'source-direction-mismatch';
 return e.retainedSegment?'source-retained':e.missingReason??'eligible-pack-segment-unexplained';
}
function classify(source,retained,p,u){
 const s=near(source.grid,p,u),r=near(retained.grid,p,u);const directed=r.aligned.filter(x=>x.dot>=angle);
 if(s.aligned.length>256||directed.length>256)return 'candidate-budget-ambiguous';
 const sg=groups(s.aligned,true),rg=groups(directed,false);
 if(sg.count>1||sg.branched)return directed.length?'source-ambiguous-with-retained':'source-ambiguous-no-retained';
 if(rg.count>1||rg.branched)return 'retained-ambiguous';
 if(!sg.count){if(rg.count)return 'retained-source-unmatched';return s.nearCount?'source-heading-uncertain':'source-axis-absent'}
 const outcomes=new Set(s.aligned.map(sourceOutcome));if(outcomes.size!==1)return 'source-mixed-reasons';
 const reason=[...outcomes][0];
 if(reason==='source-retained'){
  if(!rg.count)return 'retained-direction-or-geometry-uncertain';
  return [...rg.keys].some(k=>sg.keys.has(k))?'retained-near-single-chain':'retained-source-unmatched';
 }
 return rg.count?'retained-source-unmatched':reason;
}
export function traceReasons(source,retained,segments,boxes,{signal}={}){
 ck(source?.grid instanceof Map&&retained?.grid instanceof Map&&Array.isArray(segments)&&Array.isArray(boxes)&&boxes.length>0&&boxes.length<=1000&&boxes.every(b=>b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3]),'ENTREE');
 let points=0,lengthM=0,excludedGapM=0,gapPairs=0,invalidPairs=0,samples=0;const lengthsM=Object.create(null);
 for(const seg of segments){ck(Array.isArray(seg),'TRACE');points+=seg.length;ck(points<=100000,'BUDGET-FENETRE-POINTS');
  for(let i=1;i<seg.length;i++){ck(!signal?.aborted,'INTERROMPU');const a=seg[i-1],b=seg[i];if(!valid(a)||!valid(b)){invalidPairs++;continue}
   let x,y;try{x=pt(a);y=pt(b)}catch{invalidPairs++;continue}const d=distance(x,y);if(d>policy.maxGap){excludedGapM+=d;gapPairs++;continue}if(d<.001)continue;
   lengthM+=d;const n=Math.ceil(d/policy.step),u=[(y[0]-x[0])/d,(y[1]-x[1])/d];
   for(let j=0;j<n;j++){ck(++samples<=200000,'BUDGET-FENETRE-ECHANTILLONS');const f=(j+.5)/n,lat=a.lat+(b.lat-a.lat)*f,lon=a.lon+(b.lon-a.lon)*f,inside=boxes.some(([south,west,north,east])=>lat>=south&&lat<=north&&lon>=west&&lon<=east);
    add(lengthsM,inside?classify(source,retained,[x[0]+(y[0]-x[0])*f,x[1]+(y[1]-x[1])*f],u):'outside',d/n);
   }
  }
 }
 ck(!signal?.aborted,'INTERROMPU');return {lengthM,excludedGapM,gapPairs,invalidPairs,points,samples,lengthsM,policy:{toleranceM:policy.tolerance,maxStepM:policy.step,maxGapM:policy.maxGap,maxHeadingDifferenceDeg:45},...guards()};
}
export function combineReasonReports(reports){
 const out={lengthM:0,excludedGapM:0,gapPairs:0,invalidPairs:0,points:0,samples:0,lengthsM:Object.create(null),...guards()};
 for(const r of reports){ck(Number.isFinite(r?.lengthM)&&r.lengthM>=0&&r.lengthsM&&r.roadIdentityProven===false,'RAPPORT');for(const k of ['lengthM','excludedGapM','gapPairs','invalidPairs','points','samples']){ck(Number.isFinite(r[k])&&r[k]>=0,'RAPPORT');out[k]+=r[k]}
  let sum=0;for(const [k,n] of Object.entries(r.lengthsM)){ck(Number.isFinite(n)&&n>=0,'RAPPORT');sum+=n;add(out.lengthsM,k,n)}ck(Math.abs(sum-r.lengthM)<=Math.max(1e-6,r.lengthM*1e-9),'RAPPORT-LONGUEUR');
 }
 return out;
}

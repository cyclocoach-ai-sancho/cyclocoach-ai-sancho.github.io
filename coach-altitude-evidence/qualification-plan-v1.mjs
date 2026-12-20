import {createHash} from 'node:crypto';
import {forward,inverse} from './legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {digestPlan} from './qualification-audit.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
// First independent-reference pilot: centered windows on single retained directed edges.
// This is a geometric subset (excludes shorter edges), not a whole-network sample.
export function enumerate(graph){
 const nodes=new Map(graph.nodes.map(n=>[n.id,forward(n.lat,n.lon)])),edges=new Map();
 for(const e of graph.edges){if(!nodes.has(e.from)||!nodes.has(e.to)||e.from===e.to)continue;const low=Math.min(e.from,e.to),high=Math.max(e.from,e.to),key=`${e.wayId}:${low}:${high}`,direction=e.from===low?'forward':'reverse';edges.set(key+':'+direction,{low,high,key,direction})}
 const out=[];
 for(const e of edges.values()){
  const a=nodes.get(e.direction==='forward'?e.low:e.high),b=nodes.get(e.direction==='forward'?e.high:e.low),length=Math.hypot(b[0]-a[0],b[1]-a[1]),section='s'+hash(e.key).slice(0,20);
  for(const spanM of [40,100]){if(length<spanM+2)continue;const startM=Math.round((length-spanM)/2*1000)/1000,id='w'+hash(e.key+':'+e.direction+':'+spanM).slice(0,20),points=[];
   for(let j=0;j<=spanM/5;j++){const f=(startM+j*5)/length;points.push(inverse(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f))}
   out.push({id,section,direction:e.direction,startM,spanM,points});
  }
 }
 return out.sort((a,b)=>a.id.localeCompare(b.id));
}
// Freeze geometry independently of reference results. A separately labelled coverage pilot
// may be selected before reference reveal; never mix its error rates with the broad stratum.
export function freeze(rows,{frozenAt,perGroup=20,eligible=()=>true}={}){
 if(!Number.isSafeInteger(frozenAt)||frozenAt<=0||!Number.isInteger(perGroup)||perGroup<1||perGroup>100)throw Error('PLAN');
 const selected=[];
 for(const span of [40,100])for(const direction of ['forward','reverse']){
  const options=rows.filter(r=>r.spanM===span&&r.direction===direction&&eligible(r)).sort((a,b)=>hash('qual-pilot-v1:'+a.id).localeCompare(hash('qual-pilot-v1:'+b.id)));const sections=new Set();
  for(const r of options){if(sections.has(r.section))continue;selected.push(r);sections.add(r.section);if(sections.size===perGroup)break}
 }
 const windows=selected.map(({points,...w})=>w),plan={schema:'CCAI-grade-plan-v1',frozenAt,windows};plan.digest=digestPlan(plan);
 return {plan,geometry:selected,activationAuthorized:false,qualified:false,scope:'LONG-SINGLE-EDGE-PILOT'};
}

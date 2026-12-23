// R38R: private offline analysis only. Does not replace R38H or its gate.
import {buildSourceRoadGraph} from '../coach-route-choice/policy-v4/source-graph-v4.mjs';
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const point=n=>forward(n.lat,n.lon);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function pd(p,a,b){const v=sub(b,a),w=sub(p,a),l=dot(v,v),t=l?Math.max(0,Math.min(1,dot(w,v)/l)):0;return Math.hypot(w[0]-t*v[0],w[1]-t*v[1])}
export function segmentDistance(a,b,c,d){const v=sub(b,a),w=sub(d,c),det=cross(v,w),q=sub(c,a);if(Math.abs(det)>1e-8){const t=cross(q,w)/det,u=cross(q,v)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return 0}return Math.min(pd(a,c,d),pd(b,c,d),pd(c,a,b),pd(d,a,b))}
const segments=points=>points.length===1?[[points[0],points[0]]]:points.slice(1).map((p,i)=>[points[i],p]);
// Every unresolved relation must remain quarantined. No inference from tags,
// no graph with omitted relations is used for directions or routing.
export function verifyQuarantine(source,graph,selectedEdges){
 const nodes=new Map(source.nodes.map(n=>[n.id,n])),ways=new Map(source.ways.map(w=>[w.id,w])),included=new Set(graph.edges.map(e=>e.wayId)),selected=new Set(selectedEdges.map(e=>e.wayId)),risk=[];let unresolved=0;
 for(const r of source.relations){
  const one=buildSourceRoadGraph({...source,relations:[r]});if(!one.summary.unresolved)continue;
  unresolved++;if(!r.members.some(m=>m.role==='via'))throw Error('MISSING-VIA');
  for(const m of r.members){
   let pts;
   if(m.type==='way'){
    if(included.has(m.ref)||selected.has(m.ref))throw Error('QUARANTINE-FAILED');
    const w=ways.get(m.ref);if(!w)throw Error('MEMBER-MISSING');pts=w.nodes.map(id=>nodes.get(id));
   }else if(m.type==='node')pts=[nodes.get(m.ref)];else throw Error('MEMBER-UNSUPPORTED');
   if(!pts.length||pts.some(p=>!p))throw Error('GEOMETRY-MISSING');risk.push(...segments(pts.map(point)));
  }
 }
 if(unresolved!==graph.summary.unresolved)throw Error('COUNT-MISMATCH');
 return {unresolved,risk,allQuarantined:true};
}
// All segments intersecting the full announcement interval are included, even
// when the window covers only part of a segment. This can only over-suppress.
export function windowClear(xy,cum,start,end,risk,margin=50){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>cum.at(-1)||start>end||!Number.isFinite(margin)||margin<50||!risk.length)return false;
 let checked=0;for(let i=1;i<cum.length;i++){if(cum[i]<start||cum[i-1]>end)continue;checked++;for(const [a,b] of risk)if(segmentDistance(xy[i-1],xy[i],a,b)<margin)return false}return checked>0;
}
export function classifyStudyCandidate({candidate,xy,cum,edges,graph,risk}){
 const c=candidate;if(!['intersection','bifurcation'].includes(c.type)||!['gauche','droite'].includes(c.side))return 'UNSUPPORTED';
 let idx=1;for(let i=2;i<cum.length-1;i++)if(Math.abs(cum[i]-c.startM)<Math.abs(cum[idx]-c.startM))idx=i;
 if(Math.abs(cum[idx]-c.startM)>8)return 'VERTEX-NOT-CORROBORATED';
 const center=cum[idx];if(center<20||center+20>cum.at(-1))return 'ANGLE-WINDOW-MISSING';
 const at=t=>{let i=1;while(i<cum.length-1&&cum[i]<t)i++;const f=(t-cum[i-1])/(cum[i]-cum[i-1]);return xy[i-1].map((x,k)=>x+f*(xy[i][k]-x))};
 const u=sub(xy[idx],at(center-20)),v=sub(at(center+20),xy[idx]),angle=Math.atan2(cross(u,v),dot(u,v))*180/Math.PI;
 if(Math.abs(angle)<25||Math.abs(angle)>155||c.side!==(angle>0?'gauche':'droite'))return 'ANGLE-NOT-CORROBORATED';
 const a=edges[idx-1],b=edges[idx];if(!a||!b||!graph.transition(a,b))return 'TRANSITION-REFUSED';
 if(!graph.edges.some(e=>e.from===a.to&&e.to!==a.from&&e.to!==b.to&&graph.transition(a,e)))return 'NO-ADMITTED-ALTERNATIVE';
 if(!windowClear(xy,cum,Math.min(center,c.startM)-150,Math.max(center,c.endM)+30,risk))return 'QUARANTINE-WINDOW-REFUSED';
 return 'STUDY-CORROBORATED';
}

// Streaming per-route correspondence pilot. The validated v1 module remains unchanged.
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {policy as originalPolicy} from '../../coach-route-road-review/view.mjs';
import {pilot} from './capacity-v1.mjs';
const policy={...originalPolicy,maxSamples:pilot.matchSamples,maxWork:pilot.matchWork};
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),cell=(x,y)=>x+','+y;
function project(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/l)):0;return {t,gap:Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)}}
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

export function matchLong(index,item){
 const base={samples:0,nearby:0,ambiguous:0,continuous:false,roadIdentityProven:false,roadValidated:false,navigationAuthorized:false,activationAuthorized:false};
 const budget={work:0,samples:0};let total=0,nearby=0,ambiguous=0,states=[],complete=true,transitions=0,previous=null;
 function feed(p,u){
  ck(budget.samples<policy.maxSamples,'SAMPLES-LIMITE');budget.samples++;
  const s={p,u},cs=candidates(index,s,budget);if(cs.length)nearby++;if(new Set(cs.map(x=>x.e.physical)).size>1)ambiguous++;
  if(!previous){states=cs;if(!states.length)complete=false}
  else {const linked=cs.filter(c=>states.some(z=>connected(index,z,c,previous,p,budget)));if(linked.length){states=linked;transitions++}else{states=cs;complete=false}}
  previous=p;
 }
 try{
  ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&item.segments[0].length>=2&&item.segments[0].length<=pilot.maxRoutePoints,'TRACE');
  const pts=item.segments[0];ck(pts.every(p=>finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180),'COORDONNEES');
  let a=forward(pts[0].lat,pts[0].lon),last=null;
  for(let i=1;i<pts.length;i++){const b=forward(pts[i].lat,pts[i].lon),d=dist(a,b);ck(d<=policy.maxGap,'LACUNE');if(d>=.001){const u=[(b[0]-a[0])/d,(b[1]-a[1])/d],n=Math.ceil(d/policy.step);if(!previous)feed(a,u);for(let j=0;j<n;j++){const f=(j+.5)/n;feed([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])],u)}total+=d;last={p:b,u}}a=b}
  ck(total>=1000&&last,'DISTANCE');feed(last.p,last.u);
 }catch(e){const reason=['TRACE','COORDONNEES','LACUNE','DISTANCE','SAMPLES-LIMITE','CALCUL-LIMITE','AMBIGUITE-LIMITE'].includes(e.message)?e.message:'HORS-PROJECTION';return {...base,samples:budget.samples,nearby,ambiguous,work:budget.work,reason,limited:reason.endsWith('LIMITE')}}
 return {...base,samples:budget.samples,processed:budget.samples,nearby,ambiguous,transitions,work:budget.work,distanceKm:total/1000,continuous:complete&&states.length>0,reason:complete&&states.length?'CORRESPONDANCE-CONTINUE':'CORRESPONDANCE-INCOMPLETE',limited:false};
}

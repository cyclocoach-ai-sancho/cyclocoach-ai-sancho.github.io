// R32N derivative of R28A/R32L: passive projection; geometric search never changes original or recovery anchor. No qualified transitions in R29A5.
import {forward} from '../../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {rejoin} from '../rejoin-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const guard=()=>({navigationAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
export const limits=Object.freeze({cell:50,nearM:18,farM:40,accuracyM:12,maxAgeMs:10000,maxGapMs:15000,maxSpeedMps:25,anchorM:45,backM:15,confirm:3,targetRadiusM:8,edgeRadiusM:8,maxRejoinM:5000});
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],unit=(a,b,len)=>[(b[0]-a[0])/len,(b[1]-a[1])/len];
const cell=(p,s=limits.cell)=>Math.floor(p[0]/s)+','+Math.floor(p[1]/s);
function project(p,s){const t=Math.max(0,Math.min(1,dot([p[0]-s.a[0],p[1]-s.a[1]],s.u)/s.len));return {t,gap:d(p,[s.a[0]+t*(s.b[0]-s.a[0]),s.a[1]+t*(s.b[1]-s.a[1])])}}
export function buildTrace(item){
 ck(item?.type==='trace'&&item.segments?.length===1&&item.segments[0].length>=2&&item.segments[0].length<=100000,'TRACE');
 const pts=item.segments[0].map(p=>forward(p.lat,p.lon)),segments=[],grid=new Map();let total=0,entries=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],len=d(a,b);ck(len<=251,'LACUNE');if(len<.001)continue;
  const s={a,b,len,u:unit(a,b,len),start:total,i:i-1};segments.push(s);total+=len;
  const pad=limits.farM,lo=[Math.floor((Math.min(a[0],b[0])-pad)/limits.cell),Math.floor((Math.min(a[1],b[1])-pad)/limits.cell)],hi=[Math.floor((Math.max(a[0],b[0])+pad)/limits.cell),Math.floor((Math.max(a[1],b[1])+pad)/limits.cell)];
  for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++){ck(++entries<=2000000,'INDEX-LIMITE');const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}
 }
 ck(total>=1000,'DISTANCE');return {segments,grid,total};
}
function nearby(trace,p,radius){const out=[];for(const s of trace.grid.get(cell(p))??[]){const z=project(p,s);if(z.gap<=radius)out.push({...z,s,progress:s.start+z.t*s.len})}return out}
function uniqueAlong(c,radius){
 if(!c.length)return null;const sorted=c.slice().sort((a,b)=>a.gap-b.gap||a.progress-b.progress),best=sorted[0];
 // Nearby adjacent segment projections describe the same location; separated branches remain ambiguous.
 if(sorted.some(x=>Math.abs(x.progress-best.progress)>radius))return null;return best;
}
export function buildTargets(trace,index){
 ck(index?.graph?.routingAuthorized===false&&index.graph.routeGuidanceActive===false&&index.xy instanceof Map&&index.adj instanceof Map,'GRAPHE');
 const out=[];
 for(const [node,p] of index.xy){const opts=nearby(trace,p,limits.targetRadiusM),z=uniqueAlong(opts,20);if(!z||z.progress>trace.total-20)continue;
  // A downstream outgoing retained edge is compatible with the local route tangent.
  if(!(index.adj.get(node)??[]).some(e=>dot(z.s.u,unit(e.a,e.b,e.len))>=Math.cos(Math.PI/4)))continue;
  out.push({node,progressM:z.progress});ck(out.length<=10000,'CIBLES-LIMITE');
 }
 return out;
}
function fix(raw,now){
 if(!raw||![raw.lat,raw.lon,raw.accuracy,raw.timestamp,now].every(finite)||raw.accuracy<=0||raw.accuracy>limits.accuracyM||raw.timestamp>now+1000||now-raw.timestamp>limits.maxAgeMs)return null;
 try{return {p:forward(raw.lat,raw.lon),t:raw.timestamp,a:raw.accuracy}}catch{return null}
}
function motion(a,b){if(!a||!b)return null;const dt=(b.t-a.t)/1000,dx=d(a.p,b.p);if(dt<=0||dt>limits.maxGapMs/1000||dx/dt>limits.maxSpeedMps||dx<Math.max(8,a.a+b.a))return null;return unit(a.p,b.p,dx)}
// An edge candidate must contain both consecutive precise fixes, in the measured direction.
// Crossing/parallel ambiguity yields no candidate; no connection from raw GPS to the graph is claimed.
function edgeAssociation(index,a,b){
 const u=motion(a,b);if(!u||a.a>8||b.a>8)return null;
 const es=index.grid?.get(cell(b.p,25))??[],options=[];
 for(const e of es){const s={...e,u:unit(e.a,e.b,e.len)},x=project(a.p,s),y=project(b.p,s);if(x.gap<=limits.edgeRadiusM&&y.gap<=limits.edgeRadiusM&&y.t>x.t&&dot(u,s.u)>=Math.cos(Math.PI/4))options.push({e,t:y.t,gap:y.gap})}
 if(options.length!==1)return null;return options[0];
}
function result(state,mode,extra={}){return {state,mode,progressM:state.progressM??null,...guard(),...extra}}
export function createObserver(item,index){
 const trace=buildTrace(item),targets=buildTargets(trace,index);
 let state={progressM:null,last:null,lastOn:null,off:0,recover:0,departed:false,lastSearch:null};
 const publicState=()=>({progressM:state.progressM,off:state.off,recover:state.recover,departed:state.departed});
 function resetFix(){state.last=null;state.off=0;state.recover=0}
 function observe(raw,now=Date.now()){
  const f=fix(raw,now);if(!f){resetFix();return result(publicState(),'GPS-INDISPONIBLE')}
  const previous=state.last;if(previous&&(f.t<=previous.t||f.t-previous.t>limits.maxGapMs||d(f.p,previous.p)/((f.t-previous.t)/1000)>limits.maxSpeedMps)){resetFix();state.last=f;return result(publicState(),'GPS-DISCONTINU')}
  state.last=f;
  const near=nearby(trace,f.p,limits.nearM),far=nearby(trace,f.p,limits.farM),previousProgress=state.progressM;
  const u=motion(previous,f);
  const maxAdvance=state.lastOn?Math.min(500,Math.max(50,(f.t-state.lastOn.t)/1000*limits.maxSpeedMps+30)):limits.anchorM;
  const within=near.filter(x=>previousProgress===null?x.progress<=limits.anchorM:x.progress>=previousProgress-limits.backM&&x.progress<=previousProgress+maxAdvance);
  const aligned=u?within.filter(x=>dot(x.s.u,u)>=Math.cos(Math.PI/3)):within;
  const z=uniqueAlong(aligned,Math.max(25,2*f.a+10));
  // Do not infer completion from an unanchored fix at the end of a loop.
  if(z&&(previousProgress!==null||d(f.p,trace.segments[0].a)<=limits.nearM)){
   if(state.departed){if(++state.recover<limits.confirm)return result(publicState(),'REPRISE-A-CONFIRMER');state.departed=false;state.lastSearch=null}
   state.off=0;state.recover=0;state.progressM=Math.max(previousProgress??0,z.progress);state.lastOn=f;
   return result(publicState(),trace.total-state.progressM<=15&&state.progressM>=trace.total-15?'ARRIVEE-CANDIDATE':'SUR-TRACE',{gapM:z.gap,remainingM:Math.max(0,trace.total-state.progressM)})
  }
  state.recover=0;
  if(far.length||previousProgress===null){state.off=0;return result(publicState(),near.length?'POSITION-AMBIGUE':previousProgress===null?'DEPART-NON-CORROBORE':'PROXIMITE-INCERTAINE')}
  state.off++;if(state.off<limits.confirm)return result(publicState(),'ECART-A-CONFIRMER');
  state.departed=true;const association=edgeAssociation(index,previous,f);
  if(!association)return result(publicState(),'HORS-TRACE-SANS-ASSOCIATION',{diagnostic:'ASSOCIATION-INCERTAINE'})
  // Throttle actual search, even if a candidate was just invalidated. No cached path.
  if(state.lastSearch!==null&&f.t-state.lastSearch<15000)return result(publicState(),'HORS-TRACE-SANS-RACCORDEMENT',{diagnostic:'ATTENTE-DIAGNOSTIC'});
  state.lastSearch=f.t;
  const remaining=(1-association.t)*association.e.len;
  if(remaining>=limits.maxRejoinM)return result(publicState(),'HORS-TRACE-SANS-RACCORDEMENT',{diagnostic:'LIMITE-DIAGNOSTIC'});
  const candidate=rejoin(index,{start:association.e.to,targets:targets.filter(t=>t.progressM>=previousProgress+20),progressM:previousProgress+20,maxDistanceM:limits.maxRejoinM-remaining,maxExpanded:2000});
  if(!candidate.route)return result(publicState(),'HORS-TRACE-SANS-RACCORDEMENT',{diagnostic:candidate.reason==='LIMITE-CALCUL'?'LIMITE-DIAGNOSTIC':'AUCUNE-SOLUTION-GEOMETRIQUE'});
  // Only a scalar summary leaves the local calculation, never a path, road IDs,
  // instructions or a suggested target fed back into the progress matcher.
  return result(publicState(),'RACCORDEMENT-CANDIDAT',{diagnostic:'GEOMETRIQUE-NON-QUALIFIE',candidateDistanceM:remaining+candidate.route.distanceM});

 }
 return {observe,resetFix,get state(){return publicState()},distanceM:trace.total,targetCount:targets.length,...guard()};
}

// R32N: positive geometric observations in the FILTERED graph, never a road
// instruction. R13T requires complete named/tagged map data; R29A5 has none of
// that proof. Keep its positive-candidate and abstention principles, not its
// simulated clearance. No invented roundabout exit, no negative clearance.
const finite=Number.isFinite, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const unit=v=>{const d=Math.hypot(...v);return d?[v[0]/d,v[1]/d]:null};
const at=(s,t)=>[s.a[0]+t*(s.b[0]-s.a[0]),s.a[1]+t*(s.b[1]-s.a[1])];
const proj=(p,s)=>{const t=Math.max(0,Math.min(1,dot(sub(p,s.a),s.u)/s.len));return {progress:s.start+t*s.len,gap:dist(p,at(s,t))}};
const cell=p=>Math.floor(p[0]/50)+','+Math.floor(p[1]/50);
function pointAt(trace,x){let lo=0,hi=trace.segments.length-1;while(lo<hi){const m=(lo+hi)>>1;if(trace.segments[m].start+trace.segments[m].len<x)lo=m+1;else hi=m}const s=trace.segments[lo];return at(s,Math.max(0,Math.min(1,(x-s.start)/s.len)))}
export function prepareJunctions(trace,index,{workLimit=2000000}={}){
 const counts={nodesNearTrace:0,ambiguousNodes:0,insufficientArms:0,crowdedNodes:0};
 let work=0;const spend=()=>{if(++work>workLimit)throw Error('LIMIT')};
 const base={source:'R29A5-FILTERED-GRAPH',restrictionsVerified:false,sourceCompletenessProven:false,manoeuvresQualified:0,roundaboutsQualified:0,clearanceProven:false};
 try{
  if(!Array.isArray(index.edges)||!(index.xy instanceof Map)||!(index.adj instanceof Map)||!(trace.grid instanceof Map)||index.graph?.routingAuthorized!==false||index.graph?.routeGuidanceActive!==false)throw Error('GRAPH');
  const incoming=new Map(),neighbors=new Map();const add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v)};
  for(const e of index.edges){spend();add(incoming,e.to,e);add(neighbors,e.from,e.to);add(neighbors,e.to,e.from)}
  const proposed=[];
  for(const [id,p] of index.xy){spend();const arms=neighbors.get(id)??[];if(arms.length<3||new Set(arms).size<3)continue;
   const hits=[];for(const s of trace.grid.get(cell(p))??[]){spend();const z=proj(p,s);if(z.gap<=8)hits.push(z)}
   if(!hits.length)continue;counts.nodesNearTrace++;hits.sort((a,b)=>a.gap-b.gap||a.progress-b.progress);const k=hits[0].progress;
   if(hits.some(h=>Math.abs(h.progress-k)>25)){counts.ambiguousNodes++;continue}
   if(k<25||k>trace.total-25){counts.insufficientArms++;continue}
   const before=pointAt(trace,k-15),after=pointAt(trace,k+15);
   const choose=(edges,back,reference)=>{const u=unit(sub(reference,p));if(!u||dist(reference,p)<8)return [];
    return edges.filter(e=>{spend();if(e.len<15)return false;const v=unit(sub(back?e.a:e.b,p));return v&&dot(u,v)>=Math.cos(28*Math.PI/180)&&dist(reference,[p[0]+v[0]*15,p[1]+v[1]*15])<=10})};
   const a=choose(incoming.get(id)??[],true,before),b=choose(index.adj.get(id)??[],false,after);
   if(a.length!==1||b.length!==1||a[0].from===b[0].to){counts.ambiguousNodes++;continue}
   // At least three distinct physical arms, uniquely associated entry and
   // exit direction on the trace. Road tags, rights and legal alternatives
   // remain unknown, hence this is NOT a manoeuvre even if the angle is big.
   proposed.push({alongM:k});if(proposed.length>10000)throw Error('LIMIT');
  }
  proposed.sort((a,b)=>a.alongM-b.alongM);const crowded=new Set();
  for(let i=1;i<proposed.length;i++)if(proposed[i].alongM-proposed[i-1].alongM<60){crowded.add(i);crowded.add(i-1)}
  counts.crowdedNodes=crowded.size;
  const candidates=proposed.filter((_,i)=>!crowded.has(i));
  return {...base,...counts,status:'PREPARED',candidates};
 }catch(e){return {...base,...counts,status:e?.message==='LIMIT'?'BUDGET-REVIEW':'SOURCE-REVIEW',candidates:[]}}
}
const modes=new Set(['GPS-INDISPONIBLE','GPS-DISCONTINU','DEPART-NON-CORROBORE','POSITION-AMBIGUE','PROXIMITE-INCERTAINE','ECART-A-CONFIRMER','HORS-TRACE-SANS-ASSOCIATION','HORS-TRACE-SANS-RACCORDEMENT','RACCORDEMENT-CANDIDAT','REPRISE-A-CONFIRMER','SUR-TRACE','ARRIVEE-CANDIDATE']);
const diagnostics=new Set(['ASSOCIATION-INCERTAINE','ATTENTE-DIAGNOSTIC','LIMITE-DIAGNOSTIC','AUCUNE-SOLUTION-GEOMETRIQUE','GEOMETRIQUE-NON-QUALIFIE']);
const categories=new Set(['APPROCHE-OBSERVEE','PROXIMITE-OBSERVEE','PASSAGE-PROJETE','RETOUR-PROJETE',...modes,...diagnostics]);
export const MAX_EVENTS=256;
const approx=m=>Math.max(0,Math.round(m/10)*10);
export function createNavigationAudit(plan,start){
 let last=null,lastMode=null,lastDiagnostic=null,lastTime=start,departed=false,closed=false;
 const approach=new Set(),near=new Set(),passage=new Set(),crossing=new Set(),events=[];
 let drops=0,detours=0,returns=0,searches=0,geometry=0,noSolution=0,limited=0,gpsGaps=0;
 function add(kind,t,m=null,distance=null){if(!categories.has(kind)||!finite(t)||t<start)return;const e={kind,elapsedS:Math.round((t-start)/1000),alongM:finite(m)&&m>=0?approx(m):null,candidateDistanceM:finite(distance)&&distance>=0?approx(distance):null};if(events.length<MAX_EVENTS)events.push(e);else drops++}
 function invalidate(t,mode='GPS-INDISPONIBLE'){if(closed)return;if(lastMode!==mode){if(mode==='GPS-INDISPONIBLE'||mode==='GPS-DISCONTINU')gpsGaps++;add(mode,t);lastMode=mode}last=null;crossing.clear();lastDiagnostic=null;}
 function observe(result,now,acc){
  if(closed||!finite(now)||now<lastTime)return;lastTime=now;const mode=modes.has(result?.mode)?result.mode:'GPS-INDISPONIBLE',m=finite(result?.progressM)?result.progressM:null;
  if(mode==='GPS-INDISPONIBLE'||mode==='GPS-DISCONTINU'){invalidate(now,mode);return}
  if(mode!==lastMode){add(mode,now,m);lastMode=mode}
  const diag=diagnostics.has(result?.diagnostic)?result.diagnostic:null;
  if(diag==='GEOMETRIQUE-NON-QUALIFIE'||diag==='AUCUNE-SOLUTION-GEOMETRIQUE'||diag==='LIMITE-DIAGNOSTIC'){searches++;if(diag==='GEOMETRIQUE-NON-QUALIFIE')geometry++;else if(diag==='AUCUNE-SOLUTION-GEOMETRIQUE')noSolution++;else limited++;add(diag,now,m,diag==='GEOMETRIQUE-NON-QUALIFIE'?result.candidateDistanceM:null)}
  else if(diag&&diag!==lastDiagnostic)add(diag,now,m);lastDiagnostic=diag;
  if(['HORS-TRACE-SANS-ASSOCIATION','HORS-TRACE-SANS-RACCORDEMENT','RACCORDEMENT-CANDIDAT'].includes(mode)&&!departed){departed=true;detours++}
  const on=['SUR-TRACE','ARRIVEE-CANDIDATE'].includes(mode)&&m!==null&&finite(acc)&&acc>0&&acc<=8;
  if(!on){last=null;crossing.clear();return}
  if(departed){departed=false;returns++;add('RETOUR-PROJETE',now,m)}
  const continuous=last&&now>last.t&&now-last.t<=4000&&m>=last.m&&m-last.m<=((now-last.t)/1000)*25+15;
  if(!continuous)crossing.clear();
  if(continuous&&m>last.m){
   // Candidates sorted, use a binary lower bound and inspect only local ones.
   const a=plan.candidates,loM=last.m-45,hiM=m+150;let lo=0,hi=a.length;while(lo<hi){const i=(lo+hi)>>1;if(a[i].alongM<loM)lo=i+1;else hi=i}
   for(let i=lo;i<a.length&&a[i].alongM<=hiM;i++){const k=a[i].alongM,d=k-m;
    if(d>=25+acc&&d+acc<=150&&!approach.has(i)){approach.add(i);add('APPROCHE-OBSERVEE',now,k)}
    if(d>=acc&&d+acc<=25&&!near.has(i)){near.add(i);add('PROXIMITE-OBSERVEE',now,k)}
    if(last.m<=k-10&&m>=last.m)crossing.add(i);
    if(crossing.has(i)&&m>=k+10&&!passage.has(i)){passage.add(i);crossing.delete(i);add('PASSAGE-PROJETE',now,k)}
   }
   for(const i of crossing)if(a[i].alongM<m-45)crossing.delete(i)
  }
  last={m,t:now};
 }
 return {observe,invalidate,end(){closed=true;last=null;crossing.clear()},summary(){return {source:plan.source,planStatus:plan.status,nodesNearTrace:plan.nodesNearTrace,ambiguousNodes:plan.ambiguousNodes,insufficientArms:plan.insufficientArms,crowdedNodes:plan.crowdedNodes,candidates:plan.candidates.length,approaches:approach.size,nearApproaches:near.size,projectedPassages:passage.size,detourEpisodes:detours,projectedReturns:returns,searches,geometryCandidates:geometry,noSolution,limited,gpsGaps,events:events.map(x=>({...x})),eventsOmitted:drops,restrictionsVerified:false,sourceCompletenessProven:false,clearanceProven:false,manoeuvresQualified:0,roundaboutsQualified:0,navigationAuthorized:false,voiceAllowed:false,rawCoordinatesRetained:false,routeChanged:false,terrainValidated:false}}};
}
// Explicit whitelist at export, even when called with an untrusted diagnostic.
export function safeNavigationAudit(x){
 const num=v=>Number.isSafeInteger(v)&&v>=0?v:null;
 const keys=['nodesNearTrace','ambiguousNodes','insufficientArms','crowdedNodes','candidates','approaches','nearApproaches','projectedPassages','detourEpisodes','projectedReturns','searches','geometryCandidates','noSolution','limited','gpsGaps','eventsOmitted'];
 return {source:'R29A5-FILTERED-GRAPH',planStatus:['PREPARED','BUDGET-REVIEW','SOURCE-REVIEW'].includes(x?.planStatus)?x.planStatus:'NOT-OBSERVED',...Object.fromEntries(keys.map(k=>[k,num(x?.[k])])),events:Array.isArray(x?.events)?x.events.slice(0,MAX_EVENTS).filter(e=>categories.has(e?.kind)&&num(e.elapsedS)!==null).map(e=>({kind:e.kind,elapsedS:num(e.elapsedS),alongM:num(e.alongM),candidateDistanceM:num(e.candidateDistanceM)})):[],restrictionsVerified:false,sourceCompletenessProven:false,clearanceProven:false,manoeuvresQualified:0,roundaboutsQualified:0,navigationAuthorized:false,voiceAllowed:false,rawCoordinatesRetained:false,routeChanged:false,terrainValidated:false};
}

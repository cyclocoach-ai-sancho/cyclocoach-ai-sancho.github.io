// Passive, bounded pair observer. No navigation, voice, or live GPS acquisition.
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {verifyStage} from './stages-v1.mjs';
import {pairObservationEvidence,rejoinPair,rejoinPairSide} from './zone-rejoin-v1.mjs';
import {singleObservationEvidence,rejoinSingle} from './zone-single-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],unit=(a,b,d)=>[(b[0]-a[0])/d,(b[1]-a[1])/d];
const limits=Object.freeze({accuracyM:8,ageMs:10000,gapMs:15000,maxSpeed:25,nearM:15,farM:40,anchorM:45,edgeM:8,targetM:8,confirm:3,cell:50,maxRejoinM:5000});
const guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null,gpsAssociationProven:false,roadIdentityProven:false});
const cell=p=>Math.floor(p[0]/limits.cell)+','+Math.floor(p[1]/limits.cell);
const xy=p=>forward(p.lat,p.lon);
function project(p,s){const t=Math.max(0,Math.min(1,dot([p[0]-s.a[0],p[1]-s.a[1]],s.u)/s.len));return {t,gap:dist(p,[s.a[0]+t*(s.b[0]-s.a[0]),s.a[1]+t*(s.b[1]-s.a[1])])}}
function index(rows,pad){const grid=new Map();let count=0;for(const s of rows){const x0=Math.floor((Math.min(s.a[0],s.b[0])-pad)/limits.cell),x1=Math.floor((Math.max(s.a[0],s.b[0])+pad)/limits.cell),y0=Math.floor((Math.min(s.a[1],s.b[1])-pad)/limits.cell),y1=Math.floor((Math.max(s.a[1],s.b[1])+pad)/limits.cell);
 for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){ck(++count<=2000000,'OBSERVATION-INDEX-LIMITE');const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}}return grid}
function near(grid,p,radius){const out=[];for(const s of grid.get(cell(p))??[]){const z=project(p,s);if(z.gap<=radius)out.push({...z,s,progress:s.start+z.t*s.len})}return out}
function unique(rows){if(!rows.length)return null;const sorted=rows.slice().sort((a,b)=>a.gap-b.gap||a.progress-b.progress),best=sorted[0];return sorted.some(z=>Math.abs(z.progress-best.progress)>25)?null:best}
const sameP=(a,b)=>a.lat===b.lat&&a.lon===b.lon&&a.ele===b.ele;
async function windowPoints(store,id,w){
 const stage=await store.readStage(id,w.stageIndex),b=await verifyStage(stage);ck(stage.sha===w.stageDigest&&b.originalDigest===w.originalDigest&&w.firstOrdinal>=b.firstOrdinal&&w.lastOrdinal<=b.lastOrdinal,'OBSERVATION-REVISION');
 const pts=b.points.slice(w.firstOrdinal-b.firstOrdinal,w.lastOrdinal-b.firstOrdinal+1);ck(pts.length===w.pointCount&&sameP(pts[0],w.first)&&sameP(pts.at(-1),w.last),'OBSERVATION-TRACE');return pts
}
function fix(raw,now){if(!raw||![raw.lat,raw.lon,raw.accuracy,raw.timestamp,now].every(finite)||raw.accuracy<=0||raw.accuracy>limits.accuracyM||raw.timestamp>now+1000||now-raw.timestamp>limits.ageMs)return null;try{return {p:xy(raw),t:raw.timestamp,a:raw.accuracy}}catch{return null}}
function motion(a,b){if(!a||!b)return null;const dt=(b.t-a.t)/1000,d=dist(a.p,b.p);if(dt<=0||dt>limits.gapMs/1000||d/dt>limits.maxSpeed||d<Math.max(8,a.a+b.a))return null;return unit(a.p,b.p,d)}
const roadRows=edges=>edges.map(e=>{const a=xy(e.a),b=xy(e.b),len=dist(a,b);return {...e,a,b,len,u:len?unit(a,b,len):null}}).filter(e=>e.len>=1);
function association(grid,a,b,u){if(!u)return null;const options=[];for(const e of grid.get(cell(b.p))??[]){const x=project(a.p,e),y=project(b.p,e);if(x.gap<=limits.edgeM&&y.gap<=limits.edgeM&&x.t>0&&y.t<1&&y.t>x.t&&dot(u,e.u)>=Math.cos(Math.PI/4))options.push({e,t:y.t})}return options.length===1?options[0]:null}
export async function createPairObserver(cap,store,id,{anchorOrdinal,allowSecondAnchor=false}={}){
 const evidence=pairObservationEvidence(cap),{first,second}=evidence,m=await store.meta(id);ck(m?.status==='stored'&&m.originalDigest===first.originalDigest&&Number.isSafeInteger(anchorOrdinal)&&anchorOrdinal>=first.firstOrdinal&&anchorOrdinal<=(allowSecondAnchor===true?second.lastOrdinal:first.lastOrdinal),'OBSERVATION-ANCRE');
 const a=await windowPoints(store,id,first),b=await windowPoints(store,id,second);ck(sameP(a.at(-1),b[0]),'OBSERVATION-FRONTIERE');
 return makeObserver({cap,first,second,points:a.concat(b.slice(1)).map(xy),roadEvidence:evidence.roads,anchorOrdinal,local:(side,request)=>rejoinPairSide(cap,side,request)});
}
// Single-window passive observation and optional verified local candidate.
export async function createSingleWindowObserver(window,store,id,{anchorOrdinal,cap}={}){
 const m=await store.meta(id);ck(m?.status==='stored'&&m.originalDigest===window.originalDigest&&Number.isSafeInteger(anchorOrdinal)&&anchorOrdinal>=window.firstOrdinal&&anchorOrdinal<=window.lastOrdinal,'OBSERVATION-ANCRE');
 const points=await windowPoints(store,id,window),evidence=cap?singleObservationEvidence(cap):null;
 if(evidence)ck(JSON.stringify(evidence.window)===JSON.stringify(window),'OBSERVATION-REVISION');
 return makeObserver({first:window,second:null,points:points.map(xy),roadEvidence:[evidence?.roads??[],[]],anchorOrdinal,local:evidence?(_side,request)=>rejoinSingle(cap,request):null});
}
function makeObserver({cap,first,second,points,roadEvidence,anchorOrdinal,local}){
 const segments=[],progress=[0],offset=first.firstOrdinal;let total=0;
 for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i],len=dist(p,q);ck(len<=251,'OBSERVATION-LACUNE');if(len>=.001)segments.push({a:p,b:q,len,u:unit(p,q,len),start:total,i:i-1});total+=len;progress.push(total)}
 ck(segments.length&&total>0,'OBSERVATION-TRACE');
 const traceGrid=index(segments,limits.farM),roads=roadEvidence.map(roadRows),roadGrids=roads.map(r=>index(r,limits.edgeM)),tangents=new Map(segments.map(s=>[s.i,s.u]));
 const targetsBySide=roads.map((list,side)=>{const window=side===0?first:second,targetGroups=new Map();if(!window)return [];for(const e of list){
  const z=unique(near(traceGrid,e.a,limits.targetM));if(!z)continue;
  const i=z.t<.5?z.s.i:z.s.i+1,ordinal=offset+i,tangent=tangents.get(i);
  if(ordinal<window.firstOrdinal||ordinal>window.lastOrdinal||!tangent||dist(e.a,points[i])>limits.targetM||dot(tangent,e.u)<Math.cos(Math.PI/4))continue;
  if(!targetGroups.has(ordinal))targetGroups.set(ordinal,[]);targetGroups.get(ordinal).push({ordinal,outgoingEdge:{from:e.from,to:e.to,wayId:e.wayId},progressM:progress[i]})
 }
 const targets=[...targetGroups.values()].filter(x=>x.length===1).map(x=>x[0]);ck(targets.length<=10000,'OBSERVATION-CIBLES-LIMITE');return targets});
 let confirmed=null,last=null,lastOn=null,run=0,provisional=null,off=0;
 const anchor=progress[anchorOrdinal-offset],reset=()=>{last=null;lastOn=null;run=0;provisional=null;off=0};
 const ordinalAt=m=>{let lo=0,hi=progress.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(progress[mid]<=m)lo=mid;else hi=mid-1}return offset+lo};
 const state=()=>({confirmedOrdinal:confirmed===null?null:ordinalAt(confirmed),progressM:confirmed,off,confirmations:run});
 const result=(mode,extra={})=>({mode,state:state(),...guard(),...extra});
 function observe(raw,now=Date.now()){
  const f=fix(raw,now);if(!f){reset();return result('GPS-INDISPONIBLE')}
  const previous=last;if(previous&&(f.t<=previous.t||f.t-previous.t>limits.gapMs||dist(f.p,previous.p)/((f.t-previous.t)/1000)>limits.maxSpeed)){reset();last=f;return result('GPS-DISCONTINU')}
  last=f;const u=motion(previous,f),all=near(traceGrid,f.p,limits.nearM),far=near(traceGrid,f.p,limits.farM),aligned=u?all.filter(z=>dot(z.s.u,u)>=Math.cos(Math.PI/3)):[],z=unique(aligned);
  const reference=provisional??confirmed??anchor,maxAdvance=previous?Math.min(500,Math.max(45,(f.t-previous.t)/1000*limits.maxSpeed+15)):limits.anchorM;
  if(z&&z.progress>=reference-15&&z.progress<=reference+maxAdvance){
   off=0;provisional=Math.max(reference,z.progress);run++;
   if(run<limits.confirm)return result('SUR-TRACE-A-CONFIRMER');
   confirmed=provisional;lastOn=f;return result(second?(ordinalAt(confirmed)>=second.firstOrdinal?'FENETRE-SUIVANTE-CANDIDATE':'SUR-TRACE'):(ordinalAt(confirmed)>=first.lastOrdinal?'FIN-FENETRE-CANDIDATE':'SUR-TRACE'),{gapM:z.gap})
  }
  run=0;provisional=null;
  if(!u||far.length){off=0;return result(all.length?'POSITION-AMBIGUE-OU-IMMOBILE':'PROXIMITE-INCERTAINE')}
  if(confirmed===null||!lastOn){off=0;return result('ANCRE-A-RECONFIRMER')}
  const side=second&&ordinalAt(confirmed)>=second.firstOrdinal?1:0;
  if(!local)return result('HORS-TRACE-SANS-RACCORDEMENT');
  if(++off<limits.confirm)return result('ECART-A-CONFIRMER');
  const match=association(roadGrids[side],previous,f,u);if(!match)return result('HORS-TRACE-SANS-ASSOCIATION');
  const remain=(1-match.t)*match.e.len;if(remain>=limits.maxRejoinM)return result('HORS-TRACE-SANS-RACCORDEMENT');
  const request={incomingEdge:match.e,currentOrdinal:ordinalAt(confirmed),maxDistanceM:limits.maxRejoinM-remain};
  // Preserve the established cross-window candidate as fallback only when a local route is absent.
  let candidate=local(side,{...request,targets:targetsBySide[side].filter(t=>t.progressM>=confirmed+20)});
  if(!candidate.route&&second&&side===0&&['AUCUNE-REPRISE-AVAL','AUCUN-RACCORDEMENT-DANS-ZONE'].includes(candidate.reason))candidate=rejoinPair(cap,{...request,targets:targetsBySide[1].filter(t=>t.progressM>=confirmed+20)});
  if(!candidate.route)return result('HORS-TRACE-SANS-RACCORDEMENT',{reason:candidate.reason});
  return result('RACCORDEMENT-CANDIDAT',{candidate:{entryEdge:{from:match.e.from,to:match.e.to,wayId:match.e.wayId,positionFraction:match.t,remainingM:remain},...candidate.route,totalM:remain+candidate.route.distanceM}})
 }
 return {observe,reset,get state(){return state()},targetCount:targetsBySide.reduce((n,x)=>n+x.length,0),...guard()}
}

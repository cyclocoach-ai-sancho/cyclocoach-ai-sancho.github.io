// R38S: read-only retrospective study. No live GPS, audio, DOM, persistence,
// activation or route modification. A sealed study is not a legal route proof.
import {verifyJournal} from '../r32r/journal.mjs';
import {canonicalV4,digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {bindSelectedRouteWithSearchV4} from '../../coach-route-forecast/session/r32q/source-binding.mjs';
import {prepareDirectionalCandidatesV4} from '../../coach-route-forecast/session/r38/directional-candidates.mjs';
import {createObserver,buildTrace} from '../../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {priority} from '../../coach-route-forecast/session/r38/legacy/h6g3g6c45-manoeuvres.mjs';
import {expected} from '../../supplement/voice/catalogue.mjs';
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const guard=()=>({retrospectiveOnly:true,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,routeChanged:false,sourceWritten:false,rawCoordinatesRetained:false,physicalAudibilityProven:false,terrainValidated:false,gradeQualified:false});
const emptyIndex=()=>({graph:{routingAuthorized:false,routeGuidanceActive:false},xy:new Map(),adj:new Map(),grid:new Map(),edges:[]});
const point=x=>Array.isArray(x)&&x.length===2&&x.every(finite),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function pd(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/l)):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)}
function sd(a,b,c,d){const v=b.map((x,i)=>x-a[i]),w=d.map((x,i)=>x-c[i]),q=c.map((x,i)=>x-a[i]),cross=(x,y)=>x[0]*y[1]-x[1]*y[0],det=cross(v,w);if(Math.abs(det)>1e-8){const t=cross(q,w)/det,u=cross(q,v)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return 0}return Math.min(pd(a,c,d),pd(b,c,d),pd(c,a,b),pd(d,a,b))}
const catalogue=new Map(expected.map(x=>[x.text,x.id]));
export async function reviewStoppedDirections({header,rows,options,recipe,expectedRecipeSha,explicit=false,signal}={}){
 ck(explicit===true&&hex(expectedRecipeSha)&&options?.explicit===true,'CONSENTEMENT-ETUDE');ck(!signal?.aborted,'INTERROMPU');
 const active=()=>ck(!signal?.aborted,'INTERROMPU');const r=structuredClone(recipe),o={...options,item:structuredClone(options.item),selectedEdges:structuredClone(options.selectedEdges)};
 ck(r?.schema==='R38S-study-recipe-v1'&&r.navigationAuthorized===false&&r.expectedTraceSha===o.expectedTraceSha&&r.expectedManifestSha===o.expectedManifestSha&&r.expectedRevision===o.expectedRevision&&hex(r.bindingId),'RECETTE-IDENTITE');
 ck(await digestText(canonicalV4(r))===expectedRecipeSha,'RECETTE-EMPREINTE');
 const j=await verifyJournal(header,rows);active();ck(j.header.status==='STOPPED','ACTIVITE-NON-ARRETEE');
 const b=await bindSelectedRouteWithSearchV4(o),strict=await prepareDirectionalCandidatesV4(o);active();ck(b.status==='V4-TRACE-BOUND-CANDIDATE'&&b.bindingId===r.bindingId&&strict.status==='RESTRICTIONS-UNRESOLVED'&&strict.candidates.length===0,'TRACE-NON-LIEE');
 const trace=buildTrace(o.item);ck(Array.isArray(r.candidates)&&r.candidates.length<=2000&&Array.isArray(r.risk)&&r.risk.length>0&&r.risk.length<=50000&&r.risk.every(s=>Array.isArray(s)&&s.length===2&&s.every(point))&&Number.isSafeInteger(r.unresolved)&&r.unresolved>0,'RECETTE-SCHEMA');
 const ids=new Set(),plan={events:r.candidates.map(c=>{ck(typeof c.id==='string'&&c.id.length<200&&!ids.has(c.id)&&c.status==='STUDY-CORROBORATED'&&c.qualified===false&&['intersection','bifurcation'].includes(c.type)&&['gauche','droite'].includes(c.side)&&finite(c.startM)&&finite(c.endM)&&c.startM>=150&&c.endM>=c.startM&&c.endM+30<=trace.total,'MANOEUVRE-ETUDE');ids.add(c.id);return {...c,km:c.startM/1000,endKm:c.endM/1000}}).sort((a,b)=>a.km-b.km)};
 const observer=createObserver(o.item,emptyIndex()),seen=new Set(),events=plan.events.map(e=>({id:e.id,approachM:null,imminentM:null,windowObserved:false,passageObserved:false,approachAt:null,imminentAt:null,passageAt:null})),byId=new Map(events.map(x=>[x.id,x]));
 const stats={samples:0,distinctUsableFixes:0,duplicates:0,conflictingDuplicates:0,invalid:0,controlBreaks:0,continuityResets:0,positionUncorroborated:0,riskRefusals:0,motionUncorroborated:0,corroboratedMotionFixes:0,maxProgressM:null};
 let lastFix=null,lastGps=null,lastUsableAt=null,anchor=null,streak=0,previousConfirmed=null;
 function reset(){observer.resetFix();anchor=null;streak=0;previousConfirmed=null;lastUsableAt=null;stats.continuityResets++}
 for(const {event:e} of j.rows){active();if(e.kind==='START')continue;if(e.kind!=='SAMPLE'){if(e.kind!=='STOP'){stats.controlBreaks++;reset()}continue}stats.samples++;
  const g=e.gps;if(g.status!=='OBSERVED'||g.accuracyM>8||e.at-g.timestamp>4000){stats.invalid++;reset();continue}
  if(lastFix!==null&&g.timestamp<=lastFix){if(g.timestamp===lastFix){stats.duplicates++;if(canonicalV4(g)!==lastGps){stats.conflictingDuplicates++;reset()}}else{stats.invalid++;reset()}continue}
  if(lastUsableAt!==null&&(e.at-lastUsableAt>4000||g.timestamp-lastFix>4000))reset();lastFix=g.timestamp;lastGps=canonicalV4(g);lastUsableAt=e.at;stats.distinctUsableFixes++;
  let pxy;try{pxy=forward(g.lat,g.lon)}catch{stats.invalid++;reset();continue}const obs=observer.observe({lat:g.lat,lon:g.lon,accuracy:g.accuracyM,timestamp:g.timestamp},e.at);
  if(obs.mode!=='SUR-TRACE'||obs.gapM>8||!finite(obs.progressM)){stats.positionUncorroborated++;anchor=null;streak=0;previousConfirmed=null;continue}
  if(r.risk.some(([a,b])=>pd(pxy,a,b)<50+g.accuracyM)){stats.riskRefusals++;anchor=null;streak=0;previousConfirmed=null;continue}
  const p={xy:pxy,t:g.timestamp,a:g.accuracyM,progress:obs.progressM};
  if(!anchor){anchor=p;stats.motionUncorroborated++;continue}
  if(r.risk.some(([a,b])=>sd(anchor.xy,p.xy,a,b)<50+Math.max(p.a,anchor.a))){stats.riskRefusals++;anchor=null;streak=0;previousConfirmed=null;continue}
  const dt=(p.t-anchor.t)/1000,travel=dist(p.xy,anchor.xy),delta=p.progress-anchor.progress;
  // Journal is usually sampled at 1 Hz: wait for a real baseline of up to
  // 4 s instead of rejecting every normal 5–6 m fix-to-fix displacement.
  if(dt>0&&dt<=4&&travel<Math.max(8,p.a+anchor.a)&&delta>=0&&delta<=25*dt){stats.motionUncorroborated++;if(dt>=4){anchor=p;streak=0;previousConfirmed=null}continue}
  const moving=dt>0&&dt<=4&&travel>=Math.max(8,p.a+anchor.a)&&travel/dt<=25&&delta>=5&&delta<=25*dt&&Math.abs(delta-travel)<=Math.max(6,p.a+anchor.a);anchor=p;
  if(!moving){streak=0;previousConfirmed=null;stats.motionUncorroborated++;continue}if(++streak<2){stats.motionUncorroborated++;continue}
  stats.corroboratedMotionFixes++;stats.maxProgressM=Math.max(stats.maxProgressM??0,Math.round(p.progress));
  for(const ev of plan.events){const d=ev.startM-p.progress,x=byId.get(ev.id);if(d>=8&&d<=150)x.windowObserved=true;
   // A continuous, locally corroborated crossing, not a jump to later progress.
   if(previousConfirmed&&p.t-previousConfirmed.t<=4000&&previousConfirmed.progress<ev.startM&&p.progress>=ev.startM&&p.progress-previousConfirmed.progress<=100&&!x.passageObserved){x.passageObserved=true;x.passageAt=e.at}
  }
  const next=plan.events.find(ev=>ev.startM>=p.progress),d=next?next.startM-p.progress:Infinity,pri=priority(plan,{etat:'roule',km:p.progress/1000},seen,{enabled:d>=8&&d<=150,busy:false});
  if(pri.road){const clip=catalogue.get(pri.road.text);ck(clip&&next&&!seen.has(pri.road.id),'INTENTION-CATALOGUE');const x=byId.get(next.id);seen.add(pri.road.id);if(pri.road.id.endsWith('-approche')){x.approachM=Math.round(d);x.approachAt=e.at}else if(pri.road.id.endsWith('-imminente')){x.imminentM=Math.round(d);x.imminentAt=e.at}else throw Error('INTENTION-TYPE')}
  previousConfirmed=p;
 }
 const per=events.map(x=>({windowObserved:x.windowObserved,passageObserved:x.passageObserved,approachM:x.approachM,imminentM:x.imminentM,approachLeadMs:x.passageAt!==null&&x.approachAt!==null?x.passageAt-x.approachAt:null,imminentLeadMs:x.passageAt!==null&&x.imminentAt!==null?x.passageAt-x.imminentAt:null}));
 return {schema:'R38S-stopped-direction-study-v1',status:'STUDY-ONLY',journalIntegrityVerified:true,journalProvenance:j.header.provenance,physicalOriginIndependentlyProven:false,strictStatus:strict.status,candidateCount:events.length,stats,windowsObserved:per.filter(x=>x.windowObserved).length,passagesObserved:per.filter(x=>x.passageObserved).length,approaches:per.filter(x=>x.approachM!==null).length,imminent:per.filter(x=>x.imminentM!==null).length,perCandidate:per,...guard()};
}

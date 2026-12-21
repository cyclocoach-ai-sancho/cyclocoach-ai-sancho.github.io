// Four independent entry configurations. Route fit is a descriptive gate;
// actual training prescription and guidance require the existing D63/D71,
// context/fatigue/weather/road qualification and a separate active session.
import {summarizeRouteProfile} from './profile.mjs';
export const modes=Object.freeze(['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS']);
export const criteriaCoverage=.8;
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,token=x=>typeof x==='string'&&x.length>0&&x.length<=100;
const flags=()=>({trainingValidated:false,activationAuthorized:false,navigationAuthorized:false,coachPrescriptionActive:false,cadenceTarget:null,roadValidated:false});
const metrics=new Set(['distanceM','estimatedMinutes','ascentM','descentM','bandFraction']);
function preparedPlan(plan){
 if(!plan||plan.source!=='COACH-PLAN' || !token(plan.id)||!token(plan.revision)||!token(plan.objective)||!Array.isArray(plan.criteria)||!plan.criteria.length||plan.criteria.length>16)return false;
 const seen=new Set();let terrain=false;const required=new Set(['distanceM','estimatedMinutes','ascentM']);
 for(const c of plan.criteria){
  const key=c?.metric==='bandFraction'&&Array.isArray(c.bands)?c.metric+':'+JSON.stringify(c.bands.slice().sort((a,b)=>a-b)):c?.metric;
  if(seen.has(key)||!metrics.has(c?.metric)||c.min==null&&c.max==null||c.min!=null&&(!finite(c.min)||c.min<0)||c.max!=null&&(!finite(c.max)||c.max<0)||c.min!=null&&c.max!=null&&c.min>c.max)return false;
  seen.add(key);if(c.min!=null&&c.max!=null)required.delete(c.metric);
  if(c.metric==='bandFraction'){if(!Array.isArray(c.bands)||!c.bands.length||new Set(c.bands).size!==c.bands.length||!c.bands.every(x=>Number.isInteger(x)&&x>=0&&x<=7)||c.min>1||c.max>1)return false}
  if(c.metric==='estimatedMinutes'&&(!finite(plan.referenceSpeedKmh)||plan.referenceSpeedKmh<=0))return false;
  if(['bandFraction','ascentM','descentM'].includes(c.metric))terrain=true;
 }
 return terrain&&required.size===0;
}
function interval(c,p,plan){
 if(c.metric==='distanceM')return [p.distanceM,p.distanceM];
 if(c.metric==='estimatedMinutes'){const v=p.distanceM/1000/plan.referenceSpeedKmh*60;return [v,v]}
 if(c.metric==='ascentM'||c.metric==='descentM'){const full=p[c.metric],some=p[c.metric==='ascentM'?'observedAscentM':'observedDescentM'];return finite(full)?[full,full]:[finite(some)?some:null,null]}
 const fraction=p.bands.filter(b=>c.bands.includes(b.id)).reduce((a,b)=>a+b.fraction,0);return [fraction,Math.min(1,fraction+p.bands[8].fraction)];
}
function check(c,p,plan){
 const [lo,hi]=interval(c,p,plan),min=c.min??null,max=c.max??null,eps=1e-8;
 // Unknown upper bound can never pass a maximum; known minimum alone can
 // sometimes refute it. Unknown distance is not assigned to a slope band.
 const fail=min!==null&&finite(hi)&&hi<min-eps||max!==null&&finite(lo)&&lo>max+eps;
 const pass=(min===null||finite(lo)&&lo>=min-eps)&&(max===null||finite(hi)&&hi<=max+eps);
 let score=null;if(pass&&finite(lo)&&finite(hi)&&hi-lo<=eps&&min!==null&&max!==null)score=Math.abs(lo-(min+max)/2)/Math.max(1e-6,max-min);
 return {metric:c.metric,bands:c.bands??null,method:c.metric==='estimatedMinutes'?'CONSTANT-REFERENCE-SPEED-ESTIMATE':'DESCRIPTIVE-PROFILE',min,max,observed:{min:lo,max:hi},status:fail?'FAIL':pass?'PASS':'UNKNOWN',score};
}
function review(mode,{candidates=[],workout=null}={},combined=false){
 ck((modes.includes(mode)||combined&&mode==='TRAINING-COMBINED-REVIEW')&&Array.isArray(candidates)&&candidates.length<=12,'MODE');
 if(mode==='FREE-GPS'){
  ck(candidates.length===0&&workout===null,'SORTIE-LIBRE-SANS-PARCOURS');
  // This is a required future recorder contract, not an implemented recording.
  return {mode,routeRequired:false,trainingAssessment:'NOT-APPLICABLE',status:'ACTIVITY-RECORDING-REQUIRED',recordingImplemented:false,gpsTraceRequired:true,actualActivityRequired:true,postRideAnalysisRequired:true,routeGuidanceActive:false,workoutRequired:false,planRef:null,selectedId:null,rows:[],...flags()};
 }
 const training=mode!=='FREE-GPX';
 ck(training||workout===null,'AUCUN-ENTRAINEMENT-EN-SORTIE-LIBRE');
 ck(candidates.length>=1&&(mode!=='FREE-GPX'||candidates.length===1),'PARCOURS');
 const planOK=training&&preparedPlan(workout),ids=new Set();let points=0;
 const rows=candidates.map(c=>{
  ck(token(c?.id)&&!ids.has(c.id)&&(combined?['generated','imported'].includes(c.source):c.source===(mode==='TRAINING-GENERATED'?'generated':'imported')),'SOURCE');ids.add(c.id);
  points+=(Array.isArray(c.item?.segments)?c.item.segments:[]).reduce((s,a)=>s+(Array.isArray(a)?a.length:0),0);points+=(Array.isArray(c.overlay?.segments)?c.overlay.segments:[]).reduce((s,a)=>s+(Array.isArray(a)?a.length:0),0);ck(points<=200000,'BUDGET');
  const profile=summarizeRouteProfile(c.item,{source:c.source,overlay:c.overlay,explicitOverlay:c.explicitOverlay});
  if(profile.status==='TRACE-REVIEW')return {id:c.id,routeSource:c.source,profile,profileConforms:false,status:'TRACE-REVIEW',checks:[],score:null};
  if(!training)return {id:c.id,routeSource:c.source,profile,profileConforms:null,status:profile.status,checks:[],score:null};
  if(!planOK)return {id:c.id,routeSource:c.source,profile,profileConforms:false,status:'WORKOUT-REQUIRED',checks:[],score:null};
  if(profile.geometryReview)return {id:c.id,routeSource:c.source,profile,profileConforms:false,status:'GEOMETRY-REVIEW',checks:[],score:null};
  const checks=workout.criteria.map(c=>check(c,profile,workout));
  const status=checks.some(c=>c.status==='FAIL')?'HORS-OBJECTIF':profile.altitudeCoverage<criteriaCoverage||profile.slopeCoverage<criteriaCoverage||checks.some(c=>c.status==='UNKNOWN')?'A-COMPLETER':'CONFORME-PROFIL';
  const bounded=checks.filter(c=>c.min!==null&&c.max!==null),score=bounded.length&&bounded.every(c=>finite(c.score))?bounded.reduce((a,c)=>a+c.score,0):null;
  return {id:c.id,routeSource:c.source,profile,profileConforms:status==='CONFORME-PROFIL',status,checks,score};
 });
 const conform=rows.filter(r=>r.profileConforms===true);
 // Only a unique conforming candidate, or a uniquely best score under the
 // pre-existing plan's bounded criteria, can be selected. No forced winner.
 let selectedId=mode==='FREE-GPX'&&rows[0].status!=='TRACE-REVIEW'?rows[0].id:null;
 if(training&&conform.length===1)selectedId=conform[0].id;
 if(training&&conform.length>1&&conform.every(r=>finite(r.score))){
  const s=conform.slice().sort((a,b)=>a.score-b.score);if(s[1].score-s[0].score>1e-8)selectedId=s[0].id;
 }
 return {mode,routeRequired:true,workoutRequired:training,planRef:planOK?{id:workout.id,revision:workout.revision,objective:workout.objective}:null,trainingAssessment:!training?'NOT-APPLICABLE':!planOK?'PLAN-ABSENT':selectedId?'DESCRIPTIVE-MATCH':conform.length?'TIE-REVIEW':'NO-MATCH',selectedId,conformingIds:conform.map(r=>r.id),rows,postRideAnalysisRequired:true,recordingImplemented:false,...flags()};
}

export function reviewRouteUse(mode,options){return review(mode,options)}
// D70: mixed-source comparison uses exactly the same pre-existing criteria.
export function reviewCombinedTraining(options){return review('TRAINING-COMBINED-REVIEW',options,true)}

// R33A / NON-ACTIVE: descriptive presentation only; never alters D72 raw classification.
import {analysisBand,labels} from './grade-analysis-policy-v2.mjs';
export const boundaries=Object.freeze([-1,1,2.5,4.5,6.5,8.5,10.5]);
// Retained for further bench studies only, not for display/prescription in R32AN.
export const pilotCandidate=Object.freeze({windowMeters:100,stepMeters:20,minMeters:40,margin:0.15,qualified:false});
export const studyPolicy=Object.freeze({windows:Object.freeze([40,60,80,100]),stepMeters:20,minMeters:Object.freeze([40,80,120]),margins:Object.freeze([0.15,0.25]),uncertainty:'MAX-QUANTIZATION-AND-HALF-WINDOW-DIFFERENCE',minimumCoverage:0.45,minimumReduction:0.30});
const sane=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const flags=()=>({qualified:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
const touches=(lo,hi,margin=0)=>boundaries.some(t=>lo-margin<=t&&hi+margin>=t);
export function createGradeStability({minMeters,margin,stepMeters=20}={}){
 if(!sane(minMeters,1,1000)||!sane(margin,0,2)||!sane(stepMeters,1,minMeters)||minMeters%stepMeters!==0)throw Error('STABILITY-POLICY');
 let anchor=null,pending=null,distance=0,displayBand=null;
 const pendingReset=()=>{pending=null;distance=0;displayBand=null};
 function reset(){anchor=null;pendingReset()}
 function accept({grade,lower,upper,meters,continuous=true}={}){
  if(continuous!==true)reset();
  const raw=analysisBand(grade),band=raw.band;
  const result=(status,confirmedChange=false)=>({rawGrade:raw.raw,rawBand:band,rawKind:raw.kind,status,presentationStatus:status==='OBSERVATION-STABLE'?status:status==='INDISPONIBLE'?status:'CLASSE-INCERTAINE',displayBand,displayLabel:displayBand===null?null:labels[displayBand],confirmedChange,...flags()});
  // No interpolation across an invalid or discontinuous interval, and no fabricated zero.
  if(band===null||!sane(lower,-30,30)||!sane(upper,-30,30)||lower>grade||upper<grade||meters!==stepMeters){reset();return result('INDISPONIBLE')}
  if(touches(lower,upper)||analysisBand(lower).band!==band||analysisBand(upper).band!==band){pendingReset();return result('CLASSE-INCERTAINE')}
  if(displayBand===band&&anchor===band)return result('OBSERVATION-STABLE');
  // Old anchor is memory only. Once contradicted it is never shown as the current class.
  if(anchor!==null&&anchor!==band&&touches(lower,upper,margin)){pendingReset();return result('CLASSE-INCERTAINE')}
  if(pending!==band){pending=band;distance=0}
  displayBand=null;distance+=meters;
  if(distance<minMeters)return result('CONFIRMATION-EN-COURS');
  const changed=anchor!==null&&anchor!==band;
  anchor=band;displayBand=band;pending=null;distance=0;
  return result('OBSERVATION-STABLE',changed);
 }
 return Object.freeze({accept,reset});
}
// Uncertainty proxy for retrospective sensitivity analysis only: assumes 0.2m FIT
// altitude quantization and measures half-window gradient disagreement. This is not
// a statistical confidence interval or a calibrated error bound of road grade.
export function estimateWindow({start,mid,end,windowMeters}={}){
 if(![start,mid,end].every(z=>sane(z,-500,9000))||!sane(windowMeters,20,1000))return null;
 const grade=100*(end-start)/windowMeters,first=200*(mid-start)/windowMeters,second=200*(end-mid)/windowMeters;
 const radius=Math.max(20/windowMeters,Math.abs(first-second)/2);
 if(!sane(grade,-30,30)||!sane(grade-radius,-30,30)||!sane(grade+radius,-30,30))return null;
 return {grade,lower:grade-radius,upper:grade+radius,radius,uncertaintyQualified:false};
}
// A recorded distance/altitude geometry diagnostic, independent of timing qualification.
// No bridging pause-like gaps, duplicate timestamps, bad distance or altitude. Does
// NOT return speed, power, VAM, cadence, or any physical grade qualification.
export function geometryRuns(records){
 const counts=new Map();
 for(const x of records)if(Number.isSafeInteger(x?.time))counts.set(x.time,(counts.get(x.time)??0)+1);
 let run=[],length=0,total=0;const runs=[];
 const flush=()=>{if(run.length>1){runs.push(run);total+=length}run=[];length=0};
 for(let i=1;i<records.length;i++){
  const a=records[i-1],b=records[i],dt=b?.time-a?.time,dx=b?.distance-a?.distance,dz=b?.alt-a?.alt;
  if(![a,b].every(x=>x&&Number.isSafeInteger(x.time)&&counts.get(x.time)===1&&sane(x.distance,0,3e8)&&sane(x.alt,-500,9000))||!Number.isInteger(dt)||dt<1||dt>5||!sane(dx,.05,30*dt)||!sane(dz,-5*dt,5*dt)){flush();continue}
  if(!run.length)run.push({s:0,z:a.alt});
  length+=dx;run.push({s:length,z:b.alt});
 }
 flush();return {runs,acceptedMeters:total};
}
// Trailing fixed-length distance window every 20m. Linear interpolation internal
// only; no interpolation across runs or extrapolation. First window's warmup
// distance is not included in the denominator of sampled intervals.
export function windowSamples(run,{windowMeters,stepMeters=20}={}){
 if(!Array.isArray(run)||run.length<2||!sane(windowMeters,20,1000)||!sane(stepMeters,1,windowMeters))return [];
 const length=run.at(-1).s;let ia=0,im=0,ie=0;const out=[];
 const interp=(s,i)=>{
  while(i+1<run.length&&run[i+1].s<s)i++;
  const a=run[i],b=run[Math.min(i+1,run.length-1)];if(s<a.s||s>b.s)return [null,i];
  return [a.s===b.s?a.z:a.z+(b.z-a.z)*(s-a.s)/(b.s-a.s),i];
 };
 for(let s=windowMeters;s<=length+1e-8;s+=stepMeters){
  let a,m,e;[a,ia]=interp(s-windowMeters,ia);[m,im]=interp(s-windowMeters/2,im);[e,ie]=interp(Math.min(s,length),ie);
  out.push(estimateWindow({start:a,mid:m,end:e,windowMeters}));
 }
 return out;
}

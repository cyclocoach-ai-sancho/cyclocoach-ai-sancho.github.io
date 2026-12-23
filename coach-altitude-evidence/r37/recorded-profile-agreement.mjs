// R37C: descriptive historic FIT/MNT comparison only. No production source.
// A sample callback and continuous-segment coverage callback are externally verified.
import {analysisBand,labels} from '../grade-analysis-policy-v2.mjs';
const finite=Number.isFinite;
export const R37C_POLICY=Object.freeze({gapS:5,minSpeedMps:.8,maxSpeedMps:30,maxVerticalMps:5,windowM:Object.freeze([50,100]),maxAbsGrade:30});
const Q=R37C_POLICY;
const pos=p=>p&&finite(p.x)&&finite(p.y)&&finite(p.t);
const zOK=z=>finite(z)&&z>=-500&&z<=9000;
const validGrade=g=>finite(g)&&Math.abs(g)<=Q.maxAbsGrade;
export function quantile(a,p){if(!a.length)return null;const xs=[...a].sort((a,b)=>a-b);return xs[Math.max(0,Math.ceil(p*xs.length)-1)];}
export function summarizeErrors(a){return {count:a.length,medianSigned:quantile(a,.5),medianAbsolute:quantile(a.map(Math.abs),.5),p95Absolute:quantile(a.map(Math.abs),.95)};}
export function compareRecordedProfile(points,{sample,coverage,windows=Q.windowM}={}){
 if(!Array.isArray(points)||typeof sample!=='function'||typeof coverage!=='function'||!Array.isArray(windows)||!windows.length||windows.some(w=>!Q.windowM.includes(w))||new Set(windows).size!==windows.length)throw Error('invalid study parameters');
 const counts={pairs:0,invalidGeometry:0,nonIncreasing:0,temporalGap:0,stationaryOrTooFast:0,missingAltitude:0,verticalJump:0,outsideOrNoData:0,coverageRefused:0,accepted:0};
 let geometricM=0,withFitAltitudeM=0,acceptedM=0;const altitudeErrors=[],windowResults=Object.fromEntries(windows.map(w=>[w,[]])),states=new Map();let prev=null;
 const reset=()=>states.clear();
 for(const p of points){
  if(!pos(p)){if(prev)counts.invalidGeometry++;prev=null;reset();continue;}
  const terrain=sample(p.x,p.y);const cur={...p,mnt:terrain?.status==='CANDIDATE'&&zOK(terrain.altitudeM)?terrain.altitudeM:null};
  if(zOK(cur.alt)&&zOK(cur.mnt))altitudeErrors.push(cur.mnt-cur.alt);
  if(!prev){prev=cur;continue;}counts.pairs++;const a=prev,b=cur;prev=cur;
  const dt=b.t-a.t,d=Math.hypot(b.x-a.x,b.y-a.y);
  if(dt<=0){counts.nonIncreasing++;reset();continue;}
  if(dt>Q.gapS){counts.temporalGap++;reset();continue;}
  if(d/dt<Q.minSpeedMps||d/dt>Q.maxSpeedMps){counts.stationaryOrTooFast++;reset();continue;}
  geometricM+=d;
  if(!zOK(a.alt)||!zOK(b.alt)){counts.missingAltitude++;reset();continue;}
  if(Math.abs(b.alt-a.alt)/dt>Q.maxVerticalMps){counts.verticalJump++;reset();continue;}
  withFitAltitudeM+=d;
  if(!zOK(a.mnt)||!zOK(b.mnt)){counts.outsideOrNoData++;reset();continue;}
  if(coverage(a.x,a.y,b.x,b.y)?.status!=='CANDIDATE'){counts.coverageRefused++;reset();continue;}
  counts.accepted++;acceptedM+=d;
  for(const w of windows){let state=states.get(w);if(!state)state={start:a,d:0};state.d+=d;
   if(state.d>=w){const fit=100*(b.alt-state.start.alt)/state.d,mnt=100*(b.mnt-state.start.mnt)/state.d;
    if(validGrade(fit)&&validGrade(mnt))windowResults[w].push({distanceM:state.d,fitGrade:fit,mntGrade:mnt,fitBand:analysisBand(fit).band,mntBand:analysisBand(mnt).band});
    // Whole original samples; no fabricated interpolation across gaps; disjoint within each scale.
    state={start:b,d:0};
   }states.set(w,state);
  }
 }
 return {counts,geometricM,withFitAltitudeM,acceptedM,altitudeErrors,windows:windowResults,gradeQualified:false,roadElevationProven:false,referenceIndependentProven:false,activationAuthorized:false,cadenceTarget:null};
}
export function summarizeWindows(rows){const stats=(a)=>({...summarizeErrors(a.map(x=>x.mntGrade-x.fitGrade)),metres:a.reduce((s,x)=>s+x.distanceM,0),sameBandMetres:a.reduce((s,x)=>s+(x.fitBand===x.mntBand?x.distanceM:0),0),sameCoarseMetres:a.reduce((s,x)=>s+((x.fitBand===0?0:x.fitBand===1?1:2)===(x.mntBand===0?0:x.mntBand===1?1:2)?x.distanceM:0),0)});return {...stats(rows),byFitClass:labels.map((label,i)=>({label,...stats(rows.filter(r=>r.fitBand===i))}))};}

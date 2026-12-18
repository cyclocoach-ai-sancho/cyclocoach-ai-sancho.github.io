// R22E — strictly local descriptive coach view, no new sports algorithm.
import {inspectStage} from './stage.mjs';
const nn=x=>Number.isSafeInteger(x)&&x>=0;
const check=(x)=>{if(!x)throw Error('PROOF')};
export function describe(r){
 const c=r.coach?.context,g=r.coach?.guidance,e=r.coach?.evolution;
 check(r.status==='VERIFIED'&&r.activationAuthorized===false&&r.reopened===true&&nn(r.activities)&&nn(r.independentFITs));
 check(c?.schema==='R9A-coach-context-v1'&&c.readOnly===true&&c.activities===r.activities&&nn(c.ageDays)&&c.currentDayAligned===(c.ageDays===0)&&c.periodBasis==='archived-anchor-not-current-calendar');
 check(Object.keys(c.permissions??{}).sort().join() === 'gridChange,learning,powerTransferToRoad,prescription,recovery'&&Object.values(c.permissions).every(v=>v===false));
 check(r.coach.activePlanModified===false&&r.coach.persisted===false&&g?.maintainExistingGrid===true&&g?.automaticPrescriptionAuthorized===false&&g?.automaticLearningAuthorized===false&&g?.recoveryEstimated===false&&e?.fitnessChangeInferred===false&&e?.recoveryEstimated===false&&e?.automaticAdaptation===false);
 const groups=['strict','provisional-interior','conditional-candidate'];
 let comparisons=0,drift=0,power=0;
 for(const m of groups){const a=c.evidence[m];check(a&&[a.pairedFine,a.indoorDriftComparableRides,a.indoorPower60MinRides].every(nn));comparisons+=a.pairedFine;drift+=a.indoorDriftComparableRides;power+=a.indoorPower60MinRides}
 return {activities:r.activities,independentFITs:r.independentFITs,ageDays:c.ageDays,comparisons,drift,power,activationAuthorized:false};
}
export async function previewStage(asOf,options={}){
 const r=await inspectStage(asOf,{...options,includeCoach:true});
 if(r.status!=='VERIFIED')return {status:r.status};
 try{return {status:'PREVIEW',...describe(r)}}catch{return {status:'REVIEW'}}
}

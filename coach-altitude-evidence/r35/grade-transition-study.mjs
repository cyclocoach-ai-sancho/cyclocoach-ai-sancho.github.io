// R35F — independent, synthetic route grid. A timely Bluetooth notification
// is not proof of timely recognition of a change in road grade.
import {analysisBand,policyId} from '../grade-analysis-policy-v2.mjs';
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const finite=Number.isFinite;
const ck=(b,m)=>{if(!b)throw Error(m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const classKey=x=>x.band===null?null:x.band+':'+x.kind;
const flags=()=>({fixtureOnly:true,physicalQualified:false,gradeQualified:false,activationAuthorized:false,coachPrescriptionActive:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,referenceAccuracyCertified:false});
const quantile=(xs,q)=>xs[Math.ceil(xs.length*q)-1]??null;
export const TRANSITION_PILOT=Object.freeze({confirmationM:40,maxCellM:20,shortRampM:100,maxAgeMsExclusive:2000});
// Reference must be an explicit signed grade interval entirely within one class,
// including the neutral subtypes. Never take a candidate reading as ground truth.
function referenceClass(r){
 if(r===null)return null;
 ck(exact(r,['grade','lower','upper'])&&[r.grade,r.lower,r.upper].every(finite)&&r.lower<=r.grade&&r.grade<=r.upper,'REFERENCE-INTERVAL');
 const a=classKey(analysisBand(r.grade)),l=classKey(analysisBand(r.lower)),u=classKey(analysisBand(r.upper));
 return a!==null&&a===l&&a===u?a:null;
}
function observation(o,at){
 if(o===null)return {key:null,status:'ABSENT',age:null};
 if(!exact(o,['grade','measurementAt','receivedAt','clockUncertaintyMs'])||!finite(o.grade)||!ms(o.measurementAt)||!ms(o.receivedAt)||!ms(o.clockUncertaintyMs)||o.measurementAt>o.receivedAt||o.receivedAt>at)return {key:null,status:'INVALID',age:null};
 const age=at-o.measurementAt+o.clockUncertaintyMs;
 if(age>=TRANSITION_PILOT.maxAgeMsExclusive)return {key:null,status:'STALE',age};
 const key=classKey(analysisBand(o.grade));
 return {key,status:key===null?'INVALID':'FRESH',age};
}
// The grid is declared before observing candidate values. The observed value is
// the value available at the END of each cell, not a reconstruction of its
// interior. A distance credit represents the grid's evaluation opportunity,
// not a claim that the device was accurate continuously inside the cell.
export function assessGradeTransitionFixture({fixtureOnly=false,referenceSource,cells,confirmationM=TRANSITION_PILOT.confirmationM}={}){
 ck(fixtureOnly===true&&referenceSource==='INDEPENDENT-ROAD-REFERENCE-FIXTURE','SYNTHETIC-INDEPENDENT-REFERENCE-ONLY');
 ck(Array.isArray(cells)&&cells.length>0&&finite(confirmationM)&&confirmationM>0,'GRID');
 let prev=null,routeM=0,eligibleM=0,unknownReferenceM=0,freshM=0,correctM=0,wrongM=0,absentM=0,staleM=0,invalidM=0,unknownReferenceFreshM=0;
 const transitions=[],ages=[],runs=[];
 let run=null,lastObservation=null,conflictedAt=null;
 for(const c of cells){
  ck(exact(c,['startM','endM','startAt','endAt','reference','observed'])&&finite(c.startM)&&finite(c.endM)&&c.startM>=0&&c.endM>c.startM&&c.endM-c.startM<=TRANSITION_PILOT.maxCellM&&ms(c.startAt)&&ms(c.endAt)&&c.endAt>c.startAt&&(!prev||c.startM===prev.endM&&c.startAt===prev.endAt),'CONTIGUOUS-PREDECLARED-GRID');
  const d=c.endM-c.startM,r=referenceClass(c.reference);let o=observation(c.observed,c.endAt),newMeasurement=false;
  if(o.status==='FRESH'){
   const x=c.observed;
   if(lastObservation&&x.measurementAt<lastObservation.measurementAt)o={key:null,status:'INVALID',age:null};
   else if(lastObservation&&x.measurementAt===lastObservation.measurementAt){
    if(Object.keys(x).some(k=>x[k]!==lastObservation[k]))conflictedAt=x.measurementAt;
    if(conflictedAt===x.measurementAt)o={key:null,status:'INVALID',age:null};
   }else{lastObservation={...x};conflictedAt=null;newMeasurement=true}
  }
  routeM+=d;
  if(r===null){unknownReferenceM+=d;if(o.status==='FRESH')unknownReferenceFreshM+=d;run=null}
  else{
   eligibleM+=d;
   if(o.status==='FRESH'){freshM+=d;ages.push(o.age);if(o.key===r)correctM+=d;else wrongM+=d}
   else if(o.status==='STALE')staleM+=d;else if(o.status==='INVALID')invalidM+=d;else absentM+=d;
   // A new class after unknown reference is not an identified transition.
   if(!run||run.key!==r){
    const changed=run!==null;
    run={key:r,startM:c.startM,startAt:c.startAt,endM:c.endM,endAt:c.endAt,transition:changed,confirmedAt:null,confirmedM:null,streakM:0};
    runs.push(run)
   }
   run.endM=c.endM;run.endAt=c.endAt;
   if(run.transition&&run.confirmedAt===null){
    // Samples at cell ends show only a sequence of checks; record conservative
    // confirmation endpoint. A wrong/missing sample resets the sequence.
    if(o.key===r&&newMeasurement&&c.observed.measurementAt-c.observed.clockUncertaintyMs>=run.startAt){run.streakM+=d;if(run.streakM>=confirmationM){run.confirmedAt=c.endAt;run.confirmedM=c.endM}}
    else run.streakM=0;
   }
  }
  prev=c;
 }
 for(const r of runs.filter(x=>x.transition)){
  const lengthM=r.endM-r.startM,confirmed=r.confirmedAt!==null;
  transitions.push({toClass:r.key,lengthM,short:lengthM<TRANSITION_PILOT.shortRampM,confirmed,
   delayMs:confirmed?r.confirmedAt-r.startAt:null,delayM:confirmed?r.confirmedM-r.startM:null,
   censored:!confirmed,observedUntilM:lengthM,observedUntilMs:r.endAt-r.startAt});
 }
 const delays=transitions.filter(x=>x.confirmed).map(x=>x.delayM).sort((a,b)=>a-b);
 const timing=transitions.filter(x=>x.confirmed).map(x=>x.delayMs).sort((a,b)=>a-b);
 ages.sort((a,b)=>a-b);
 const share=(a,b)=>b>0?a/b:null;
 ck(Math.abs(routeM-eligibleM-unknownReferenceM)<1e-6&&Math.abs(eligibleM-freshM-absentM-staleM-invalidM)<1e-6&&Math.abs(freshM-correctM-wrongM)<1e-6,'DENOMINATORS');
 return {policyId,pilot:{...TRANSITION_PILOT,confirmationM},routeM,eligibleM,unknownReferenceM,unknownReferenceFreshM,
  freshM,correctM,wrongM,absentM,staleM,invalidM,referenceCoverage:share(eligibleM,routeM),freshCoverageWhole:share(freshM,routeM),
  freshCoverageEligible:share(freshM,eligibleM),correctClassCoverageWhole:share(correctM,routeM),correctClassCoverageEligible:share(correctM,eligibleM),
  conditionalClassAccuracy:share(correctM,freshM),ageP95Ms:quantile(ages,.95),ageMaxMs:ages.at(-1)??null,
  transitions,transitionCount:transitions.length,confirmedCount:delays.length,censoredCount:transitions.length-delays.length,shortCensoredCount:transitions.filter(x=>x.short&&x.censored).length,
  confirmedOnlyMedianM:quantile(delays,.5),confirmedOnlyMaxM:delays.at(-1)??null,confirmedOnlyMedianMs:quantile(timing,.5),
  status:'DESCRIPTIVE-FIXTURE-ONLY',...flags()};
}

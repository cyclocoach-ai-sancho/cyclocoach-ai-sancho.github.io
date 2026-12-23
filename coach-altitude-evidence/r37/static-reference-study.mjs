// R37G: descriptive comparison of repeated signed static angles with independent measured rise/run.
import {reversal} from './inertial-grade-study.mjs';
const rad=Math.PI/180,deg=180/Math.PI,finite=Number.isFinite;
const flags=()=>({gradeQualified:false,roadElevationProven:false,referenceIndependentProven:false,activationAuthorized:false,cadenceTarget:null});
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
// Proposed tolerances for a future feasibility study, never D63 qualification.
export const REFERENCE_STUDY_POLICY=Object.freeze({minPairs:3,maxPairs:12,minRunM:1,minReferenceAbsGrade:2,maxReferenceAbsGrade:15,maxReferenceUncertaintyPP:.25,maxSpreadDeg:.20,maxOffsetSpreadDeg:.20,maxDifferencePP:.5});
const P=REFERENCE_STUDY_POLICY;
export function assessStaticReference({reference,pairs,source,setupId,signConfirmed=false}={}){
 const bad=reason=>({status:'REFERENCE-REVIEW',reason,...flags()});
 if(!reference||reference.kind!=='independent-rise-run'||reference.declaredIndependent!==true||![reference.riseM,reference.runM,reference.riseUncertaintyM,reference.runUncertaintyM].every(finite)||reference.runM<P.minRunM||reference.riseUncertaintyM<=0||reference.runUncertaintyM<=0||reference.runM<=reference.runUncertaintyM||!Array.isArray(pairs)||pairs.length<P.minPairs||pairs.length>P.maxPairs||!['gravity','accelerationIncludingGravity'].includes(source)||typeof setupId!=='string'||!setupId.trim()||setupId.length>128||signConfirmed!==true)return bad('metadata-or-reference');
 const g=100*reference.riseM/reference.runM,extremes=[];for(const x of [-1,1])for(const y of [-1,1])extremes.push(100*(reference.riseM+x*reference.riseUncertaintyM)/(reference.runM+y*reference.runUncertaintyM));const uncertainty=Math.max(...extremes.map(x=>Math.abs(x-g)));
 if(Math.abs(g)<P.minReferenceAbsGrade||Math.abs(g)>P.maxReferenceAbsGrade||uncertainty>P.maxReferenceUncertaintyPP)return bad('reference-range-or-uncertainty');
 const grades=[],angles=[],offsets=[],seen=new Set();
 for(const pair of pairs){if(!pair||pair.source!==source||pair.setupId!==setupId||typeof pair.id!=='string'||!pair.id||seen.has(pair.id)||pair.declaredStill!==true||pair.forwardStable!==true||pair.reverseStable!==true||![pair.forwardAngleDeg,pair.reverseAngleDeg].every(finite)||Math.abs(pair.forwardAngleDeg)>45||Math.abs(pair.reverseAngleDeg)>45)return bad('incomplete-or-inconsistent-pair');seen.add(pair.id);const r=reversal(pair.forwardAngleDeg*rad,pair.reverseAngleDeg*rad);grades.push(r.gradePercent);angles.push(r.angleRadians*deg);offsets.push(r.offsetRadians*deg);}
 const medianGrade=median(grades),medianOffsetDeg=median(offsets),angleSpreadDeg=Math.max(...angles)-Math.min(...angles),offsetSpreadDeg=Math.max(...offsets)-Math.min(...offsets),maxGradeDifferencePP=Math.max(...grades.map(x=>Math.abs(x-g)+uncertainty));
 const failures=[];if(angleSpreadDeg>P.maxSpreadDeg)failures.push('angle-repeatability');if(offsetSpreadDeg>P.maxOffsetSpreadDeg)failures.push('offset-repeatability');if(maxGradeDifferencePP>P.maxDifferencePP)failures.push('reference-agreement');if(Math.sign(medianGrade)!==Math.sign(g))failures.push('sign');
 return {status:failures.length?'REFERENCE-REVIEW':'STATIC-REFERENCE-CANDIDATE',failures,metrics:{referenceGrade:g,referenceUncertaintyPP:uncertainty,medianGrade,medianOffsetDeg,angleSpreadDeg,offsetSpreadDeg,maxGradeDifferencePP,pairs:pairs.length},policy:P,...flags()};
}

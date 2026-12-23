// R37D: offline analysis of a voluntary future static capture, not a sensor provider.
// Time in ms on one monotonic clock, up vectors in device coordinates.
import {angleRadians} from './inertial-grade-study.mjs';
const finite=Number.isFinite;
export const STATIC_STUDY_POLICY=Object.freeze({durationMs:600000,minHz:10,minSecondCoverage:.95,maxGapMs:500,maxP95DeviationDeg:.20,maxDriftDeg:.10,maxSamples:120000,minGravityMps2:8,maxGravityMps2:12});
const P=STATIC_STUDY_POLICY;const q=(xs,f)=>{if(!xs.length)return null;const a=[...xs].sort((a,b)=>a-b);return a[Math.max(0,Math.ceil(a.length*f)-1)];};
const flags=()=>({gradeQualified:false,roadElevationProven:false,referenceIndependentProven:false,activationAuthorized:false,cadenceTarget:null});
export function assessStaticCapture({samples,startMs,endMs,forwardAxis,source,visibleThroughout,declaredStill,clock='monotonic'}={}){
 const bad=(reason)=>({status:'INVALID-CAPTURE',reason,...flags()});
 if(!Array.isArray(samples)||samples.length>P.maxSamples||!finite(startMs)||!finite(endMs)||endMs<startMs+P.durationMs||endMs>startMs+P.durationMs+1000||clock!=='monotonic'||!['gravity','accelerationIncludingGravity'].includes(source)||visibleThroughout!==true||declaredStill!==true)return bad('capture-metadata');
 const angles=[],times=[],norms=[],bins=new Array(600).fill(0);let last=-Infinity,invalid=0;
 for(const s of samples){if(!s||!finite(s.t)||s.t<startMs||s.t>endMs||s.t<=last)return bad('timestamp');last=s.t;if(s.t>=startMs+P.durationMs)continue;
  if(!Array.isArray(s.up)||s.up.length!==3||!s.up.every(finite)){invalid++;continue;}
  const norm=Math.hypot(...s.up);if(norm<P.minGravityMps2||norm>P.maxGravityMps2){invalid++;continue;}
  let a;try{a=angleRadians(s.up,forwardAxis)*180/Math.PI;}catch{return bad('axis-or-vector');}
  angles.push(a);times.push(s.t);norms.push(norm);bins[Math.floor((s.t-startMs)/1000)]++;
 }
 if(!angles.length)return bad('no-valid-samples');
 const span=P.durationMs/1000,median=q(angles,.5),head=angles.filter((_,i)=>times[i]<startMs+60000),tail=angles.filter((_,i)=>times[i]>=startMs+P.durationMs-60000);
 const drift=head.length&&tail.length?q(tail,.5)-q(head,.5):null;
 let maxGap=Math.max(times[0]-startMs,startMs+P.durationMs-times.at(-1));for(let i=1;i<times.length;i++)maxGap=Math.max(maxGap,times[i]-times[i-1]);
 const metrics={validSamples:angles.length,invalidSamples:invalid,actualMeanHz:angles.length/span,secondCoverage:bins.filter(n=>n>=P.minHz).length/bins.length,maxGapMs:maxGap,medianAngleDeg:median,p95AbsoluteDeviationDeg:q(angles.map(a=>Math.abs(a-median)),.95),medianGravityNorm:q(norms,.5),driftDeg:drift};
 const failures=[];if(metrics.actualMeanHz<P.minHz)failures.push('rate');if(metrics.secondCoverage<P.minSecondCoverage)failures.push('coverage');if(maxGap>P.maxGapMs)failures.push('gap');if(metrics.p95AbsoluteDeviationDeg>P.maxP95DeviationDeg)failures.push('noise');if(drift===null||Math.abs(drift)>P.maxDriftDeg)failures.push('drift');if(invalid>0)failures.push('invalid-samples');
 return {status:failures.length?'STATIC-REVIEW':'STATIC-STABILITY-CANDIDATE',failures,metrics,policy:P,...flags()};
}

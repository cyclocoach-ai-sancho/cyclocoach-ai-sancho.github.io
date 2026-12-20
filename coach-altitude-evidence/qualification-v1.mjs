// A27-01: descriptive evaluation only. Never qualifies a live slope or a cadence target.
import {classifyGrade} from './grade-class-v1.mjs';
import {bandOf} from './legacy/terrain-guide-g9/range.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
export const protocol=Object.freeze({version:'A27-01-v1',spans:Object.freeze([40,100]),maxWindows:20000,maxAbsGrade:25});
const safe=()=>({activationAuthorized:false,roadElevationProven:false,qualified:false,target:null,voiceAllowed:false,navigationAuthorized:false});
function header(d,kind){
 ck(d?.schema==='CCAI-grade-'+kind+'-v1'&&hash(d.planDigest)&&Array.isArray(d.sourceDigests)&&d.sourceDigests.length>=1&&d.sourceDigests.length<=100&&d.sourceDigests.every(hash)&&new Set(d.sourceDigests).size===d.sourceDigests.length,'PROVENANCE');
 ck(Number.isSafeInteger(d.frozenAt)&&d.frozenAt>0&&Array.isArray(d.rows)&&d.rows.length<=protocol.maxWindows,'SOURCE');
}
function windows(plan){
 ck(plan?.schema==='CCAI-grade-plan-v1'&&hash(plan.digest)&&Array.isArray(plan.windows)&&plan.windows.length>=1&&plan.windows.length<=protocol.maxWindows,'PLAN');
 const ids=new Map(),groups=new Map();
 for(const w of plan.windows){
  ck(key(w.id)&&!ids.has(w.id)&&key(w.section)&&['forward','reverse'].includes(w.direction)&&finite(w.startM)&&w.startM>=0&&protocol.spans.includes(w.spanM),'FENETRE');
  ids.set(w.id,w);const k=JSON.stringify([w.section,w.direction,w.spanM]);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(w.startM);
 }
 // Non-overlapping windows within each direction and scale; do not aggregate scales
 // or treat opposite passages on the same road as independent observations.
 for(const [k,g] of groups){const span=JSON.parse(k)[2];g.sort((a,b)=>a-b);for(let i=1;i<g.length;i++)ck(g[i]-g[i-1]>=span-1e-8,'RECOUVREMENT')}
 return ids;
}
function indexRows(rows,ids){
 const out=new Map();for(const r of rows){
  ck(r&&ids.has(r.id)&&!out.has(r.id),'ASSOCIATION');
  const w=ids.get(r.id);ck(r.section===w.section&&r.direction===w.direction&&r.startM===w.startM&&r.spanM===w.spanM,'ALIGNEMENT');out.set(r.id,r);
 }return out;
}
function referenceGrade(r,w){
 // Explicit, reviewed road-surface evidence is required, not just a terrain raster,
 // barometric FIT, repeated candidate passes, nor a declared vertical datum.
 if(!r||r.review!=='ROAD-REFERENCE-REVIEWED'||r.roadSurface!==true||r.datumVerified!==true||r.alignmentVerified!==true)return null;
 if(![r.zStartM,r.zEndM,r.deltaZBoundM,r.distanceBoundM].every(finite)||r.deltaZBoundM<0||r.distanceBoundM<0||r.distanceBoundM>=w.spanM)return null;
 const dz=r.zEndM-r.zStartM,lo=dz-r.deltaZBoundM,hi=dz+r.deltaZBoundM,dmin=w.spanM-r.distanceBoundM,dmax=w.spanM+r.distanceBoundM;
 const ends=[100*lo/dmin,100*lo/dmax,100*hi/dmin,100*hi/dmax],grade=100*dz/w.spanM,lower=Math.min(...ends),upper=Math.max(...ends);
 if(![grade,lower,upper].every(finite)||Math.max(Math.abs(lower),Math.abs(upper))>protocol.maxAbsGrade)return null;
 const classification=classifyGrade({grade,lower,upper,provenance:'road-reference'});
 return {grade,lower,upper,band:classification.stableBand?.id??null};
}
const median=x=>{if(!x.length)return null;const a=[...x].sort((a,b)=>a-b);return(a[(a.length-1)>>1]+a[a.length>>1])/2};
const quantile=(x,q)=>x.length?[...x].sort((a,b)=>a-b)[Math.ceil(q*x.length)-1]:null;
const div=(a,b)=>b?a/b:null;
function metrics(rows){
 const ref=rows.filter(x=>x.ref),pair=ref.filter(x=>x.grade!==null),errors=pair.map(x=>x.grade-x.ref.grade),abs=errors.map(Math.abs),robust=pair.map(x=>Math.max(Math.abs(x.grade-x.ref.lower),Math.abs(x.grade-x.ref.upper)));
 const classifiable=pair.filter(x=>x.ref.band!==null),wrong=classifiable.filter(x=>bandOf(x.grade)!==x.ref.band);
 const sections=new Set(pair.map(x=>x.section));
 return {planned:rows.length,referenceAvailable:ref.length,candidateAvailable:rows.filter(x=>x.grade!==null).length,paired:pair.length,referenceCoverage:div(ref.length,rows.length),pairCoveragePlan:div(pair.length,rows.length),pairCoverageReference:div(pair.length,ref.length),pairedSections:sections.size,
  medianSignedError:median(errors),meanSignedError:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null,medianAbsoluteError:median(abs),p90AbsoluteError:quantile(abs,.9),p90WorstReferenceIntervalError:quantile(robust,.9),
  referenceBandClassifiable:classifiable.length,referenceBandAmbiguous:pair.length-classifiable.length,wrongBand:wrong.length,wrongBandRate:div(wrong.length,classifiable.length)};
}
export function evaluate(plan,reference,candidate){
 const ids=windows(plan);header(reference,'reference');header(candidate,'candidate');
 ck(reference.planDigest===plan.digest&&candidate.planDigest===plan.digest&&candidate.frozenAt>=plan.frozenAt&&reference.frozenAt>=plan.frozenAt&&Number.isSafeInteger(plan.frozenAt)&&plan.frozenAt>0,'REVISION');
 ck(Number.isSafeInteger(reference.revealedAt)&&reference.revealedAt>=reference.frozenAt&&candidate.frozenAt<reference.revealedAt,'AVEUGLE');
 ck(!candidate.sourceDigests.some(h=>reference.sourceDigests.includes(h))&&key(reference.sourceFamily)&&key(candidate.sourceFamily)&&reference.sourceFamily!==candidate.sourceFamily,'INDEPENDANCE');
 ck(reference.independentReview===true&&reference.sourceKind==='independent-road-survey','REFERENCE');
 const refs=indexRows(reference.rows,ids),pred=indexRows(candidate.rows,ids),rows=[];
 for(const w of ids.values()){
  const r=referenceGrade(refs.get(w.id),w),c=pred.get(w.id);
  const grade=c?.status==='candidate'&&finite(c.grade)&&Math.abs(c.grade)<=protocol.maxAbsGrade?c.grade:null;
  rows.push({...w,ref:r,grade});
 }
 const scales=protocol.spans.map(span=>{const rs=rows.filter(r=>r.spanM===span);return {spanM:span,...metrics(rs),directions:['forward','reverse'].map(direction=>({direction,...metrics(rs.filter(r=>r.direction===direction))})),bands:Array.from({length:8},(_,band)=>({band,...metrics(rs.filter(r=>r.ref?.band===band))})),ambiguousReferences:rs.filter(r=>r.ref&&r.ref.band===null).length}});
 return {schema:'CCAI-grade-qualification-report-v1',protocol:protocol.version,scales,provenanceStatus:'DECLARED-REVIEW-NOT-AUTHENTICATED',independenceProven:false,acceptanceThresholdsSet:false,...safe()};
}

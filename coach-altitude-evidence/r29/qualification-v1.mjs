import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {bandOf} from '../legacy/terrain-guide-g9/range.mjs';
import {evaluate} from '../qualification-v1.mjs';
import {digestPlan} from '../qualification-audit.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=await readFile(new URL('./protocol.json',import.meta.url));
export const protocolDigest=sha(bytes),criteria=JSON.parse(bytes);
const finite=Number.isFinite,key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x),ck=(b,m)=>{if(!b)throw Error(m)};
const hashes=x=>Array.isArray(x)&&x.length>0&&x.every(s=>/^[a-f0-9]{64}$/.test(s))&&new Set(x).size===x.length;
const safe=()=>({qualified:false,cadenceTarget:null,voiceAllowed:false,activationAuthorized:false,navigationAuthorized:false});
export const pointPlanDigest=p=>sha(JSON.stringify({schema:p.schema,protocolDigest:p.protocolDigest,frozenAt:p.frozenAt,sites:p.sites}));
const mid=a=>{const b=[...a].sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2};
const grade=deg=>100*Math.tan(deg*Math.PI/180);
// Short inclinometer point screening does NOT qualify 40/100m mean slope.
export function screenPoints(plan,reference,candidates){
 ck(plan?.schema==='CCAI-R29-point-plan-v1'&&plan.protocolDigest===protocolDigest&&plan.digest===pointPlanDigest(plan)&&Number.isSafeInteger(plan.frozenAt)&&plan.frozenAt>0&&Array.isArray(plan.sites)&&plan.sites.length===criteria.pointScreening.plannedSites,'PLAN');
 const ids=new Map(),physical=new Set();
 for(const s of plan.sites){ck(key(s.id)&&key(s.section)&&!ids.has(s.id)&&!physical.has(s.section)&&Number.isInteger(s.provisionalBand)&&s.provisionalBand>=0&&s.provisionalBand<8&&['forward','reverse'].includes(s.direction),'SITE');ids.set(s.id,s);physical.add(s.section)}
 for(let i=0;i<8;i++)ck(plan.sites.filter(s=>s.provisionalBand===i).length===criteria.pointScreening.plannedSitesPerProvisionalBand,'REPARTITION');
 ck(reference?.protocolDigest===protocolDigest&&reference.planDigest===plan.digest&&reference.sourceKind==='digital-inclinometer'&&hashes(reference.sourceDigests)&&reference.independentReview===true&&Number.isSafeInteger(reference.frozenAt)&&Number.isSafeInteger(reference.revealedAt)&&reference.frozenAt>=plan.frozenAt&&reference.revealedAt>=reference.frozenAt,'REFERENCE');
 const index=(rows)=>{ck(Array.isArray(rows),'LIGNES');const m=new Map();for(const r of rows){const s=ids.get(r?.id);ck(s&&!m.has(r.id)&&s.section===r.section&&s.direction===r.direction,'ALIGNEMENT');m.set(r.id,r)}return m};
 const rr=index(reference.rows),refs=new Map();
 for(const s of ids.values()){
  const r=rr.get(s.id);
  if(!r||r.roadSurface!==true||r.calibrationVerified!==true||r.alignmentVerified!==true||r.review!=='ROAD-REFERENCE-REVIEWED'||!Array.isArray(r.anglesDeg)||r.anglesDeg.length!==3||!r.anglesDeg.every(x=>finite(x)&&Math.abs(x)<=15)||!finite(r.instrumentBoundDeg)||r.instrumentBoundDeg<0||r.instrumentBoundDeg>2)continue;
  const a=mid(r.anglesDeg),lo=grade(Math.min(...r.anglesDeg)-r.instrumentBoundDeg),hi=grade(Math.max(...r.anglesDeg)+r.instrumentBoundDeg),g=grade(a);
  if(![g,lo,hi].every(finite)||Math.max(Math.abs(lo),Math.abs(hi))>25)continue;
  refs.set(s.id,{grade:g,lower:lo,upper:hi,band:hi-lo<=criteria.pointScreening.maxReferenceIntervalWidthGradePoints&&bandOf(lo)===bandOf(hi)?bandOf(g):null})
 }
 ck(Array.isArray(candidates)&&candidates.length===2&&new Set(candidates.map(x=>x?.sourceKind)).size===2,'CANDIDATS');
 const sources=candidates.map(c=>{
  ck(c&&['mnt','fit-barometric'].includes(c.sourceKind)&&c.protocolDigest===protocolDigest&&c.planDigest===plan.digest&&(c.sourceKind!=='fit-barometric'||c.barometricProvenanceReviewed===true)&&hashes(c.sourceDigests)&&!c.sourceDigests.some(h=>reference.sourceDigests.includes(h))&&Number.isSafeInteger(c.frozenAt)&&c.frozenAt>=plan.frozenAt&&c.frozenAt<reference.revealedAt,'INDEPENDANCE-OU-AVEUGLE');
  const cm=index(c.rows),pairs=[];
  for(const s of ids.values()){const ref=refs.get(s.id),r=cm.get(s.id);if(!ref||r?.supportComparable!==true||!finite(r.grade)||Math.abs(r.grade)>25)continue;pairs.push({band:ref.band,error:r.grade-ref.grade,wrong:ref.band!==null&&bandOf(r.grade)!==ref.band})}
  const calc=(rows)=>{const a=rows.map(r=>Math.abs(r.error)).sort((x,y)=>x-y);return {paired:rows.length,bias:rows.length?rows.reduce((v,r)=>v+r.error,0)/rows.length:null,medianAbsoluteError:a.length?mid(a):null,p90AbsoluteError:a.length?a[Math.ceil(a.length*.9)-1]:null,wrongBand:rows.filter(r=>r.wrong).length}};
  return {source:c.sourceKind,paired:pairs.length,ambiguousPairs:pairs.filter(r=>r.band===null).length,bands:Array.from({length:8},(_,band)=>({band,referenceSites:[...refs.values()].filter(r=>r.band===band).length,...calc(pairs.filter(r=>r.band===band))}))}
 });
 return {schema:'CCAI-R29-point-screening-report-v1',protocolDigest,planned:ids.size,referenceAvailable:refs.size,ambiguousReference:[...refs.values()].filter(r=>r.band===null).length,sources,scale:'LOCAL-POINT-ONLY',...safe()};
}
export function windowScreen(plan,reference,candidate){
 ck(plan?.digest===digestPlan(plan)&&plan.protocolDigest===protocolDigest&&reference?.protocolDigest===protocolDigest&&candidate?.protocolDigest===protocolDigest,'EMPREINTE-PLAN');
 const result=evaluate(plan,reference,candidate),w=criteria.windows;
 const scales=result.scales.map(s=>{
  const bands=s.bands.map(b=>({...b,passesPilot:b.pairedSections>=w.minPairedDistinctSectionsPerBandPerScale&&b.referenceBandClassifiable===b.paired&&Number.isFinite(b.medianSignedError)&&Math.abs(b.medianSignedError)<=w.maxAbsMedianSignedErrorGradePoints&&Number.isFinite(b.medianAbsoluteError)&&b.medianAbsoluteError<=w.maxMedianAbsoluteErrorGradePoints&&Number.isFinite(b.p90WorstReferenceIntervalError)&&b.p90WorstReferenceIntervalError<=w.maxP90WorstReferenceIntervalErrorGradePoints&&b.wrongBandRate!==null&&b.wrongBandRate<=w.maxWrongBandRate}));
  return {...s,bands,passesPilot:s.pairCoveragePlan!==null&&s.pairCoveragePlan>=w.minPairCoveragePlan&&bands.every(b=>b.passesPilot)}
 });
 return {schema:'CCAI-R29-window-screen-v1',protocolDigest,scales,passesPilot:scales.every(s=>s.passesPilot),independenceProven:false,referenceReviewRequired:true,...safe()};
}

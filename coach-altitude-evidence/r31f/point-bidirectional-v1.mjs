// Additive, frozen before measurements. Local point tests are not 40/100m grade surveys.
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {criteria,protocolDigest} from '../r29/qualification-v1.mjs';
import {bandOf} from '../legacy/terrain-guide-g9/range.mjs';
const bytes=await readFile(new URL('./protocol-addendum.json',import.meta.url)),sha=x=>createHash('sha256').update(x).digest('hex');
export const addendumDigest=sha(bytes),addendum=JSON.parse(bytes);
if(addendum.baseProtocolSha256!==protocolDigest)throw Error('BASE-DIGEST');
const P=addendum.pointScreening,ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>/^[a-f0-9]{64}$/.test(x??''),int=x=>Number.isSafeInteger(x)&&x>0,key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
const med=a=>{const b=[...a].sort((a,b)=>a-b);return (b[(b.length-1)>>1]+b[b.length>>1])/2},grade=deg=>100*Math.tan(deg*Math.PI/180);
const safe=()=>({qualified:false,cadenceTarget:null,voiceAllowed:false,activationAuthorized:false,navigationAuthorized:false,windowGradeQualified:false});
const hashes=a=>Array.isArray(a)&&a.length>0&&a.every(hex)&&new Set(a).size===a.length;
const angles=a=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=15);
export function freezePlan(sites,frozenAt){
 ck(int(frozenAt)&&Array.isArray(sites)&&sites.length===P.sites,'PLAN');
 const ids=new Set(),sections=new Set(),locs=new Set(),clean=[];
 for(const s of sites){
  ck(key(s.id)&&key(s.section)&&hex(s.locationDigest)&&!ids.has(s.id)&&!sections.has(s.section)&&!locs.has(s.locationDigest)&&Number.isInteger(s.provisionalBand)&&s.provisionalBand>=0&&s.provisionalBand<8&&['forward','reverse'].includes(s.canonicalDirection),'SITE');
  ck(s.safeStationaryOffTraffic===true&&s.bridge===false&&s.deepCut===false&&s.denseCover===false,'SITE-SCREENING');
  ids.add(s.id);sections.add(s.section);locs.add(s.locationDigest);
  clean.push({id:s.id,section:s.section,locationDigest:s.locationDigest,provisionalBand:s.provisionalBand,canonicalDirection:s.canonicalDirection,safeStationaryOffTraffic:true,bridge:false,deepCut:false,denseCover:false});
 }
 for(let b=0;b<8;b++)ck(clean.filter(s=>s.provisionalBand===b).length===P.sitesPerCanonicalBand,'BANDS');
 const plan={schema:'CCAI-R31F-point-plan-v1',baseProtocolDigest:protocolDigest,addendumDigest,frozenAt,sites:clean};return {...plan,digest:sha(JSON.stringify(plan))};
}
export function reviewCalibration(c){
 ck(c&&key(c.instrumentRef)&&int(c.beforeAt)&&int(c.afterAt)&&c.afterAt>c.beforeAt&&Number.isFinite(c.instrumentBoundDeg)&&c.instrumentBoundDeg>0&&c.instrumentBoundDeg<=2,'CALIBRATION');
 const before=c.before,after=c.after;
 const ok=x=>x?.levelSurfaceVerified===true&&angles(x.forward)&&angles(x.reverse)&&[...x.forward,...x.reverse].every(a=>Math.abs(a)<=P.maxFlatResidualDeg);
 return {valid:ok(before)&&ok(after),beforeValid:ok(before),afterValid:ok(after),...safe()};
}
export function reviewPoints(plan,reference,candidates){
 const frozen=freezePlan(plan.sites,plan.frozenAt);ck(plan.digest===frozen.digest&&plan.addendumDigest===addendumDigest&&plan.baseProtocolDigest===protocolDigest,'PLAN-DIGEST');
 ck(reference?.planDigest===plan.digest&&reference.addendumDigest===addendumDigest&&reference.sourceKind==='digital-inclinometer'&&hashes(reference.sourceDigests)&&reference.independentReview===true&&int(reference.frozenAt)&&reference.frozenAt>=plan.frozenAt&&int(reference.revealedAt)&&reference.revealedAt>=reference.frozenAt&&Array.isArray(reference.calibrations)&&Array.isArray(reference.rows),'REFERENCE');
 const sites=new Map(frozen.sites.map(s=>[s.id,s])),cal=new Map(),refs=new Map(),seen=new Set(),rejected={};
 const reject=k=>rejected[k]=(rejected[k]??0)+1;
 for(const c of reference.calibrations){ck(!cal.has(c.instrumentRef)&&c.beforeAt>=plan.frozenAt&&c.afterAt<=reference.frozenAt,'CALIBRATION-BINDING');cal.set(c.instrumentRef,{...c,...reviewCalibration(c)})}
 for(const r of reference.rows){
  const s=sites.get(r.id);ck(s&&!seen.has(r.id)&&s.locationDigest===r.locationDigest&&s.canonicalDirection===r.canonicalDirection,'REFERENCE-SITE');seen.add(r.id);
  const c=cal.get(r.instrumentRef);
  if(!c?.valid||!int(r.measuredAt)||r.measuredAt<c.beforeAt||r.measuredAt>c.afterAt){reject('CALIBRATION');continue}
  if(r.roadSurface!==true||r.sameSupportVerified!==true||r.alignmentVerified!==true||r.safeStationaryOffTraffic!==true||!angles(r.forward)||!angles(r.reverse)){reject('SUPPORT-OR-READINGS');continue}
  const a=r.forward,b=r.reverse.map(x=>-x),difference=Math.abs(med(a)-med(b));
  if(difference>P.maxNormalizedDirectionMedianDifferenceDeg){reject('DIRECTION-DISAGREEMENT');continue}
  const values=[...a,...b],lo=grade(Math.min(...values)-c.instrumentBoundDeg),hi=grade(Math.max(...values)+c.instrumentBoundDeg),g=grade(med(values));
  if(![lo,hi,g].every(Number.isFinite)||Math.max(Math.abs(lo),Math.abs(hi))>25){reject('RANGE');continue}
  const narrow=hi-lo<=criteria.pointScreening.maxReferenceIntervalWidthGradePoints,band=narrow&&bandOf(lo)===bandOf(hi)?bandOf(g):null;
  refs.set(r.id,{band,forward:{grade:g,lower:lo,upper:hi,band},reverse:{grade:-g,lower:-hi,upper:-lo,band:narrow&&bandOf(-hi)===bandOf(-lo)?bandOf(-g):null}});
 }
 const calc=a=>{const errors=a.map(x=>Math.abs(x.error)).sort((a,b)=>a-b);return {paired:a.length,bias:a.length?a.reduce((n,x)=>n+x.error,0)/a.length:null,medianAbsoluteError:a.length?med(errors):null,p90AbsoluteError:a.length?errors[Math.ceil(a.length*.9)-1]:null,wrongBand:a.filter(x=>x.wrong).length,unclassifiable:a.filter(x=>x.unclassifiable).length}};
 ck(Array.isArray(candidates)&&candidates.length===2&&new Set(candidates.map(x=>x.sourceKind)).size===2,'CANDIDATES');
 const allHashes=new Set(reference.sourceDigests),sources=[];
 for(const c of candidates){
  ck(['mnt','fit-barometric'].includes(c.sourceKind)&&c.planDigest===plan.digest&&c.addendumDigest===addendumDigest&&hashes(c.sourceDigests)&&!c.sourceDigests.some(h=>allHashes.has(h))&&int(c.frozenAt)&&c.frozenAt>=plan.frozenAt&&c.frozenAt<reference.revealedAt&&(c.sourceKind!=='fit-barometric'||c.barometricProvenanceReviewed===true)&&Array.isArray(c.rows),'INDEPENDENCE');for(const h of c.sourceDigests)allHashes.add(h);
  const directionRows={forward:[],reverse:[]},cs=new Set();
  for(const r of c.rows){const s=sites.get(r.id),ref=refs.get(r.id);ck(s&&!cs.has(r.id)&&r.locationDigest===s.locationDigest&&r.canonicalDirection===s.canonicalDirection,'CANDIDATE-SITE');cs.add(r.id);if(!ref)continue;
   for(const direction of P.directions){const d=r[direction],a=ref[direction];if(d?.supportComparable!==true||!Number.isFinite(d.grade)||Math.abs(d.grade)>25)continue;
    directionRows[direction].push({canonicalBand:ref.band,error:d.grade-a.grade,wrong:a.band!==null&&bandOf(d.grade)!==a.band,unclassifiable:a.band===null});
   }
  }
  sources.push({source:c.sourceKind,directions:P.directions.map(direction=>({direction,...calc(directionRows[direction]),bands:Array.from({length:8},(_,band)=>({canonicalBand:band,referenceSites:[...refs.values()].filter(r=>r.band===band).length,...calc(directionRows[direction].filter(r=>r.canonicalBand===band))}))}))});
 }
 return {schema:'CCAI-R31F-point-bidirectional-report-v1',planDigest:plan.digest,addendumDigest,planned:sites.size,referenceAvailable:refs.size,missing:sites.size-seen.size,rejected,ambiguousReference:[...refs.values()].filter(r=>r.band===null).length,distinctReferenceSitesPerCanonicalBand:Array.from({length:8},(_,b)=>[...refs.values()].filter(r=>r.band===b).length),sources,scale:'LOCAL-POINT-ONLY',...safe()};
}

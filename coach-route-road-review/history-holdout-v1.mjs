// R29F: separate chronological recurrence from safety or evidence of surface.
// Only exact single-segment candidate observations from R29E are accepted.
const ck=(b,m)=>{if(!b)throw Error(m)};
const ordinary=new Set(['residential','tertiary','secondary','primary','unclassified','living_street']);
const candidateTypes=new Set(['TAG-CANDIDATE','UNKNOWN-ORDINARY-SURFACE','EXPLICIT-OR-UNRESOLVED-DIRECTION','EXCLUSION-REMAINS']);
const absent=new Set([null,'','unknown','unspecified']);
const guards=()=>({automaticInclusionAuthorized:false,roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,negativeEvidenceFromAbsence:false,heldOutGeographicTruth:false,navigationAuthorized:false,activationAuthorized:false});
export const holdoutPolicy=Object.freeze({trainFraction:.7,minimumDays:2,minimumCoverage:.8});
export function splitDays(days){
 ck(Array.isArray(days)&&days.every(Number.isSafeInteger),'JOURS');
 const sorted=[...new Set(days)].sort((a,b)=>a-b);
 ck(sorted.length>=4,'JOURS-INSUFFISANTS');
 const n=Math.floor(sorted.length*holdoutPolicy.trainFraction);
 return Object.freeze({train:Object.freeze(sorted.slice(0,n)),holdout:Object.freeze(sorted.slice(n))});
}
function insert(intervals,a,b){
 let out=[],inserted=false;
 for(const [x,y] of intervals){
  if(y<a)out.push([x,y]);else if(b<x){if(!inserted){out.push([a,b]);inserted=true}out.push([x,y])}else{a=Math.min(a,x);b=Math.max(b,y)}
 }
 if(!inserted)out.push([a,b]);return out;
}
const coverage=intervals=>intervals.reduce((n,[a,b])=>n+b-a,0);
const qualifyDays=(days,min,filter)=>[...days].filter(([d,i])=>filter(d)&&coverage(i)+1e-12>=min).length;
const newCount=()=>({directedSegments:0,metres:0});
function add(map,key,len){const r=map[key]??newCount();r.directedSegments++;r.metres+=len;map[key]=r}
function cohort(e){return e.candidateType==='UNKNOWN-ORDINARY-SURFACE'?'UNKNOWN-ORDINARY-SURFACE':e.candidateType==='TAG-CANDIDATE'?'TAG-CANDIDATE':'EXCLUSION-REMAINS'}
function surfaceState(s){return s===null?'ABSENT':s===''?'EMPTY':s==='unknown'?'UNKNOWN':s==='unspecified'?'UNSPECIFIED':'DECLARED'}
export function createHoldoutReview(days){
 const split=splitDays(days),train=new Set(split.train),holdout=new Set(split.holdout),entries=new Map();let dataset=null;
 function observe(sample,{activityKind,day}={}){
  ck(activityKind==='road'&&(train.has(day)||holdout.has(day)),'ACTIVITE-NON-QUALIFIEE');
  const o=sample?.segmentObservation;if(!o)return false;
  ck(sample.status==='UNIQUE-SOURCE-CHAIN'&&sample.roadIdentityProven===false&&sample.automaticInclusionAuthorized===false&&sample.surfaceProvenByFit===false&&sample.accessProven===false&&sample.candidateType===o.candidateType&&sample.tagReason===o.tagReason&&sample.highway===o.highway&&sample.surface===o.surface,'OBSERVATION-PROVENANCE');
  ck(/^osm-[a-f0-9]{64}$/.test(o.dataset)&&typeof o.segmentKey==='string'&&o.segmentKey.startsWith(o.dataset+':')&&Number.isFinite(o.segmentLengthM)&&o.segmentLengthM>=1&&Number.isFinite(o.from)&&Number.isFinite(o.to)&&o.from>=0&&o.to<=1&&o.to>o.from&&['forward','reverse'].includes(o.direction)&&candidateTypes.has(o.candidateType)&&typeof o.tagReason==='string'&&typeof o.highway==='string'&&(o.surface===null||typeof o.surface==='string'),'OBSERVATION');
  if(o.candidateType==='UNKNOWN-ORDINARY-SURFACE')ck(ordinary.has(o.highway)&&absent.has(o.surface)&&o.tagReason==='uncertain-noncycleway-excluded','SURFACE-INCOHERENTE');
  if(dataset===null)dataset=o.dataset;ck(o.dataset===dataset,'SOURCE-REVISION');
  const key=o.segmentKey+':'+o.direction,signature=JSON.stringify([o.segmentLengthM,o.candidateType,o.tagReason,o.highway,o.surface]),e=entries.get(key)??{signature,len:o.segmentLengthM,candidateType:o.candidateType,reason:o.tagReason,highway:o.highway,surface:o.surface,days:new Map()};
  ck(e.signature===signature,'OBSERVATION-CONFLIT');e.days.set(day,insert(e.days.get(day)??[],o.from,o.to));entries.set(key,e);return true;
 }
 function summary(){
  const chronological=Object.create(null),sensitivity=Object.create(null),unknownRoadTypes=Object.create(null),unknownSurfaceState=Object.create(null),exclusionReasons=Object.create(null);
  for(const e of entries.values()){
   const c=cohort(e),l=e.len,all80=qualifyDays(e.days,.8,()=>true),all90=qualifyDays(e.days,.9,()=>true);
   const train80=qualifyDays(e.days,.8,d=>train.has(d)),test80=qualifyDays(e.days,.8,d=>holdout.has(d));
   const trainRepeated=train80>=2,heldQualified=test80>=1,heldSeen=[...e.days.keys()].some(d=>holdout.has(d));
   const k=trainRepeated?(heldQualified?'TRAIN-REPEATED-HOLDOUT-QUALIFIED':heldSeen?'TRAIN-REPEATED-HOLDOUT-PARTIAL':'TRAIN-REPEATED-HOLDOUT-NOT-OBSERVED'):(heldQualified?'TRAIN-NOT-REPEATED-HOLDOUT-QUALIFIED':'NEITHER-QUALIFIED');
   add(chronological,c+'|'+k,l);
   for(const [threshold,n] of [['80-2',all80>=2],['80-3',all80>=3],['80-5',all80>=5],['90-2',all90>=2]])if(n)add(sensitivity,c+'|'+threshold,l);
   if(all80>=2&&c==='UNKNOWN-ORDINARY-SURFACE'){add(unknownRoadTypes,e.highway,l);add(unknownSurfaceState,surfaceState(e.surface),l)}
   if(all80>=2&&c==='EXCLUSION-REMAINS')add(exclusionReasons,e.candidateType+'|'+e.reason,l);
  }
  return {schema:'R29F-historical-holdout-v1',dataset,trainDays:train.size,holdoutDays:holdout.size,directedSegments:entries.size,chronological,sensitivity,unknownRoadTypes,unknownSurfaceState,exclusionReasons,policy:holdoutPolicy,...guards()};
 }
 return {observe,summary};
}

// R29K — private review queue; no alteration to map tags or route eligibility.
const ck=(b,m)=>{if(!b)throw Error(m)};
const ordinary=new Set(['residential','tertiary','secondary','primary','unclassified','living_street']);
const unknown=new Set([null,'','unknown','unspecified']);
const hard=new Set(['asphalt','concrete','concrete:plates','concrete:lanes','paved','paving_stones','sett','cobblestone','unhewn_cobblestone','chipseal','bitumen','tarmac']);
const other=new Set(['gravel','fine_gravel','pebblestone','ground','dirt','earth','compacted','unpaved','grass','clay','stone','rock','rocky','sand','mud','woodchips','ice','snow','salt','metal','grass_paver','mixed','unknown']);
const guard=()=>({automaticInclusionAuthorized:false,roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,negativeEvidenceFromAbsence:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
function parse(o){
 ck(/^osm-[a-f0-9]{64}$/.test(o.dataset??'')&&typeof o.segmentKey==='string'&&o.segmentKey.startsWith(o.dataset+':'),'SOURCE-KEY');
 const parts=o.segmentKey.slice(o.dataset.length+1).split(':');
 ck(parts.length===3&&/^\d+$/.test(parts[0])&&Number.isSafeInteger(Number(parts[0]))&&Number(parts[0])>0,'SOURCE-KEY');
 const p=parts.slice(1).map(s=>s.split(',').map(x=>x.trim()?Number(x):NaN));
 ck(p.every(x=>x.length===2&&x.every(Number.isFinite))&&parts[1]!==parts[2]&&Number.isFinite(o.segmentLengthM)&&o.segmentLengthM>=1&&Math.abs(Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])-o.segmentLengthM)<1e-6,'SEGMENT');
 return {way:parts[0],ends:parts.slice(1)}
}
function insert(intervals,a,b){
 const out=[];let inserted=false;
 for(const [x,y] of intervals){if(y<a)out.push([x,y]);else if(b<x){if(!inserted){out.push([a,b]);inserted=true}out.push([x,y])}else{a=Math.min(a,x);b=Math.max(b,y)}}
 if(!inserted)out.push([a,b]);return out;
}
const qualifying=days=>[...days.values()].filter(i=>i.reduce((n,[a,b])=>n+b-a,0)+1e-12>=.8).length;
const priority=n=>n>=5?5:n>=3?3:2;
function groupEligible(entries){
 const groups=new Map();
 for(const e of entries){const k=e.way+'|'+e.highway,a=groups.get(k)??[];a.push(e);groups.set(k,a)}
 const items=[];
 function item(a){const keys=a.map(e=>e.key).sort(),minDays=a.reduce((n,e)=>Math.min(n,e.bestDays),Infinity),metres=a.reduce((n,e)=>n+e.len,0);
  items.push({segmentKeys:keys,highway:a[0].highway,physicalSegments:a.length,metres,minQualifiedDays:minDays,priorityDays:priority(minDays),status:'REVIEW-ONLY',...guard()})}
 for(const es of groups.values()){
  const byEnd=new Map();
  for(const [i,e] of es.entries())for(const p of e.ends){const a=byEnd.get(p)??[];a.push(i);byEnd.set(p,a)}
  const seen=new Set();
  for(let i=0;i<es.length;i++){if(seen.has(i))continue;const q=[i],component=[],ends=new Set();seen.add(i);
   for(let j=0;j<q.length;j++){const e=es[q[j]];component.push(e);for(const p of e.ends){ends.add(p);for(const n of byEnd.get(p)??[])if(!seen.has(n)){seen.add(n);q.push(n)}}}
   // Branched/cyclic components are not treated as one continuous review unit.
   if(component.length>=ends.size||[...ends].some(p=>byEnd.get(p).length>2)){for(const e of component)item([e])}else item(component)
  }
 }
 items.sort((a,b)=>b.priorityDays-a.priorityDays||b.metres-a.metres||a.segmentKeys[0].localeCompare(b.segmentKeys[0]));return items
}
export function createSurfaceReviewQueue(){
 const entries=new Map();let dataset=null;
 function observe(sample,{activityKind,day}={}){
  ck(activityKind==='road'&&Number.isSafeInteger(day),'ACTIVITE-NON-QUALIFIEE');
  const o=sample?.segmentObservation;
  if(sample?.status!=='UNIQUE-SOURCE-CHAIN'||sample.candidateType!=='UNKNOWN-ORDINARY-SURFACE'||!o)return false;
  ck(sample.roadIdentityProven===false&&sample.surfaceProvenByFit===false&&sample.accessProven===false&&sample.automaticInclusionAuthorized===false&&o.candidateType===sample.candidateType&&o.tagReason===sample.tagReason&&o.tagReason==='uncertain-noncycleway-excluded'&&o.surface===sample.surface&&unknown.has(o.surface)&&o.highway===sample.highway&&ordinary.has(o.highway)&&['forward','reverse'].includes(o.direction)&&Number.isFinite(o.from)&&Number.isFinite(o.to)&&o.from>=0&&o.to<=1&&o.to>o.from,'OBSERVATION');
  const {way,ends}=parse(o);if(dataset===null)dataset=o.dataset;ck(o.dataset===dataset,'SOURCE-REVISION');
  const key=o.segmentKey,signature=JSON.stringify([o.segmentLengthM,o.highway,o.surface]),e=entries.get(key)??{key,way,ends,len:o.segmentLengthM,highway:o.highway,signature,directions:{forward:new Map(),reverse:new Map()}};
  ck(e.signature===signature,'OBSERVATION-CONFLIT');const d=e.directions[o.direction];d.set(day,insert(d.get(day)??[],o.from,o.to));entries.set(key,e);return true
 }
 function finish(){
  const candidates=[],byPriority=Object.create(null);let eligibleDirectedSegments=0,directedM=0;
  for(const e of entries.values()){const q=Object.values(e.directions).map(qualifying),bestDays=Math.max(...q);for(const n of q)if(n>=2){eligibleDirectedSegments++;directedM+=e.len}if(bestDays>=2)candidates.push({...e,bestDays})}
  const items=groupEligible(candidates);
  for(const item of items){const k=String(item.priorityDays),v=byPriority[k]??{reviewUnits:0,physicalSegments:0,metres:0};v.reviewUnits++;v.physicalSegments+=item.physicalSegments;v.metres+=item.metres;byPriority[k]=v}
  return {dataset,items,summary:{schema:'R29K-surface-review-queue-v1',dataset,eligibleDirectedSegments,directedM,eligiblePhysicalSegments:candidates.length,physicalM:candidates.reduce((n,e)=>n+e.len,0),reviewUnits:items.length,byPriority,...guard()}}
 }
 return {observe,finish}
}
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=Date.parse(s+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s}
// Record external/local evidence for EXACT segments, never a global or inferred approval.
// A declared observation is a review record, not independently authenticated truth.
export function createSurfaceReviewLedger(queue,{today}={}){
 ck(queue?.summary?.schema==='R29K-surface-review-queue-v1'&&queue.summary.automaticInclusionAuthorized===false&&validDate(today)&&Array.isArray(queue.items),'QUEUE');
 const pinned=queue.dataset;ck(/^osm-[a-f0-9]{64}$/.test(pinned??'')&&queue.summary.dataset===pinned,'QUEUE-REVISION');
 const known=new Set(),records=new Map();
 for(const i of queue.items){ck(i.status==='REVIEW-ONLY'&&i.automaticInclusionAuthorized===false&&Array.isArray(i.segmentKeys)&&i.segmentKeys.length,'QUEUE-ITEM');for(const k of i.segmentKeys){ck(typeof k==='string'&&k.startsWith(pinned+':')&&!known.has(k),'QUEUE-SEGMENT');known.add(k)}}
 function record({dataset,segmentKeys,kind,observedOn,surface,reference,explicitlyVerified}={}){
  ck(dataset===pinned&&Array.isArray(segmentKeys)&&segmentKeys.length>0&&new Set(segmentKeys).size===segmentKeys.length&&segmentKeys.every(k=>known.has(k)),'REVIEW-SEGMENTS');
  ck(['DIRECT-FIELD-OBSERVATION','DOCUMENTED-INDEPENDENT-SOURCE'].includes(kind)&&explicitlyVerified===true&&validDate(observedOn)&&observedOn<=today&&typeof reference==='string'&&reference.trim().length>0&&reference.length<=2000&&(hard.has(surface)||other.has(surface)),'REVIEW-EVIDENCE');
  const item=Object.freeze({kind,observedOn,surface,reference:reference.trim()});for(const k of segmentKeys){const a=records.get(k)??[];if(!a.some(x=>JSON.stringify(x)===JSON.stringify(item)))a.push(item);records.set(k,a)}
  return {recordedSegments:segmentKeys.length,...guard()}
 }
 function status(key,dataset=pinned){
  if(dataset!==pinned)return {status:'STALE-SOURCE-REVISION',...guard()};
  ck(known.has(key),'REVIEW-SEGMENT');const a=records.get(key)??[],classes=new Set(a.map(x=>hard.has(x.surface)?'HARD':x.surface==='unknown'||x.surface==='mixed'?'INDETERMINATE':'OTHER'));
  const state=!a.length?'REVIEW-NEEDED':classes.size!==1?'CONFLICT-REVIEW-NEEDED':classes.has('HARD')?'DECLARED-HARD-EVIDENCE-TO-REVIEW':classes.has('OTHER')?'DECLARED-NONHARD-EVIDENCE-TO-REVIEW':'INDETERMINATE-REVIEW-NEEDED';
  return {status:state,records:a.map(x=>({...x})),...guard()}
 }
 return {record,status}
}

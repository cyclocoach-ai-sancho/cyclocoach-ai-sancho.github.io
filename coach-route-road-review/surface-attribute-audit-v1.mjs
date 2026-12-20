// R29L: compare auxiliary source tags against declared surface, not field truth.
// No inference of pavement, safety or permission from an absent or auxiliary tag.
import {qualify} from '../coach-route-choice/legacy/policy.mjs';
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const ordinary=new Set(['residential','tertiary','secondary','primary','unclassified','living_street']);
const absent=new Set([undefined,'','unknown','unspecified']);
const guard=()=>({surfaceProvenByFit:false,surfaceProvenByAttributes:false,groundTruthValidated:false,unknownSurfaceProbabilityEstimated:false,automaticInclusionAuthorized:false,accessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
const canonical=t=>JSON.stringify(Object.entries(t).sort(([a],[b])=>a.localeCompare(b)));
function cues(t){
 const list=['ALL'];
 if(['excellent','good'].includes(t.smoothness))list.push('SMOOTHNESS-GOOD-OR-EXCELLENT');
 if(t.tracktype==='grade1')list.push('TRACKTYPE-GRADE1');
 if(typeof t.ref==='string'&&t.ref.trim())list.push('ROAD-REFERENCE-PRESENT');
 if(typeof t.lanes==='string'&&/^\d+$/.test(t.lanes)&&Number(t.lanes)>=2&&Number(t.lanes)<=20)list.push('TWO-OR-MORE-LANES');
 if(list.length===1)list.push('NONE-OF-THESE-CUES');
 return list
}
export function classifySurfaceAttributes(tags){
 ck(tags&&typeof tags==='object'&&Object.values(tags).every(x=>typeof x==='string'),'TAGS');
 if(!ordinary.has(tags.highway))return {status:'OUTSIDE-ORDINARY-ROAD',...guard()};
 const without={...tags};delete without.surface;
 // Only ordinary ways which would pass all other profile checks on missing surface.
 if(qualify(without)[0]!=='uncertain-noncycleway-excluded')return {status:'OTHER-EXCLUSION',...guard()};
 const [reason,direction]=qualify(tags);
 const label=absent.has(tags.surface)?'UNKNOWN':reason==='hard-surface-candidate'&&direction?'DECLARED-HARD':['loose-surface-excluded','rough-or-unsafe'].includes(reason)?'DECLARED-EXCLUDED-SURFACE':'DECLARED-OTHER';
 return {status:'PROFILE-COMPARABLE',highway:tags.highway,label,cues:cues(tags),...guard()}
}
const blank=()=>({ways:0,declaredHard:0,declaredExcludedSurface:0,declaredOther:0,unknown:0});
function add(map,k,label){const x=map[k]??blank();x.ways++;x[{ 'DECLARED-HARD':'declaredHard','DECLARED-EXCLUDED-SURFACE':'declaredExcludedSurface','DECLARED-OTHER':'declaredOther',UNKNOWN:'unknown'}[label]]++;map[k]=x}
function addQueue(map,k,e){const x=map[k]??{ways:0,physicalSegments:0,metres:0};x.ways++;x.physicalSegments+=e.segments;x.metres+=e.metres;map[k]=x}
function keyData(k,dataset){
 ck(typeof k==='string'&&k.startsWith(dataset+':'),'QUEUE-KEY');const p=k.slice(dataset.length+1).split(':');
 ck(p.length===3&&/^\d+$/.test(p[0])&&Number.isSafeInteger(Number(p[0]))&&Number(p[0])>0,'QUEUE-KEY');
 const xy=p.slice(1).map(a=>a.split(',').map(x=>x.trim()?Number(x):NaN));
 ck(xy.every(p=>p.length===2&&p.every(Number.isFinite)),'QUEUE-KEY');const length=Math.hypot(xy[0][0]-xy[1][0],xy[0][1]-xy[1][1]);ck(length>=1,'QUEUE-KEY');return {id:Number(p[0]),length}
}
export function createSurfaceAttributeAudit(queue){
 const dataset=queue?.dataset;
 ck(/^osm-[a-f0-9]{64}$/.test(dataset??'')&&queue.summary?.schema==='R29K-surface-review-queue-v1'&&queue.summary.dataset===dataset&&queue.summary.automaticInclusionAuthorized===false&&Array.isArray(queue.items),'QUEUE');
 const wanted=new Map(),keys=new Set(),seen=new Map(),compared=new Set();
 const byHighway=Object.create(null),byCue=Object.create(null),spatial=Object.create(null),queueByCue=Object.create(null),queueByHighway=Object.create(null),statusCounts=Object.create(null);
 let matchedSegments=0,matchedM=0;
 for(const item of queue.items){ck(item.status==='REVIEW-ONLY'&&ordinary.has(item.highway)&&Array.isArray(item.segmentKeys)&&item.segmentKeys.length,'QUEUE-ITEM');for(const k of item.segmentKeys){ck(!keys.has(k),'QUEUE-DUPLICATE');keys.add(k);const {id,length}=keyData(k,dataset),e=wanted.get(id)??{highway:item.highway,segments:0,metres:0};ck(e.highway===item.highway,'QUEUE-CLASS');e.segments++;e.metres+=length;wanted.set(id,e)}}
 function recordWay(feature){
  const id=Number(feature?.properties?.osm_id),tags=feature?.properties?.all_tags,coords=feature?.geometry?.coordinates;
  ck(Number.isSafeInteger(id)&&id>0&&tags&&typeof tags.highway==='string'&&(!('highway' in feature.properties)||feature.properties.highway===tags.highway)&&Array.isArray(coords)&&coords.length>=2&&feature.geometry.type==='LineString','SOURCE');
  const first=coords[0];ck(Array.isArray(first)&&first.length>=2&&first.slice(0,2).every(Number.isFinite),'COORD');
  // OSM way is the count unit; duplicated source ID with incompatible tags or start fails.
  const signature=JSON.stringify([canonical(tags),first.slice(0,2)]);if(seen.has(id)){ck(seen.get(id)===signature,'SOURCE-DUPLICATE-CONFLICT');return false}seen.set(id,signature);
  const x=classifySurfaceAttributes(tags);statusCounts[x.status]=(statusCounts[x.status]??0)+1;
  if(x.status==='PROFILE-COMPARABLE'){
   const [east,north]=forward(first[1],first[0]),tileX=Math.floor(east/10000),tileY=Math.floor(north/10000),fold=((tileX+tileY)%3+3)%3===0?'HELD-TILE':'OTHER-TILES';
   add(byHighway,x.highway,x.label);
   for(const c of x.cues){add(byCue,c,x.label);add(spatial,fold+'|'+x.highway+'|'+c,x.label)}
  }
  const w=wanted.get(id);if(w){
   ck(x.status==='PROFILE-COMPARABLE'&&x.label==='UNKNOWN'&&x.highway===w.highway,'QUEUE-SOURCE-CONFLICT');
   compared.add(id);matchedSegments+=w.segments;matchedM+=w.metres;
   addQueue(queueByHighway,w.highway,w);for(const c of x.cues)addQueue(queueByCue,c,w);
  }
  return true
 }
 function summary(){
  ck(compared.size===wanted.size&&matchedSegments===queue.summary.eligiblePhysicalSegments&&Math.abs(matchedM-queue.summary.physicalM)<1e-5,'QUEUE-SOURCE-INCOMPLETE');
  return {schema:'R29L-surface-attribute-audit-v1',dataset,sourceWays:seen.size,statusCounts,byHighway,byCue,spatial,queueWays:wanted.size,queuePhysicalSegments:matchedSegments,queueMetres:matchedM,queueByCue,queueByHighway,...guard()}
 }
 return {recordWay,summary}
}

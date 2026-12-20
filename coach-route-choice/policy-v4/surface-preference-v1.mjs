// R31E: non-active V4 candidate ranking, local exclusion of exact physical segments.
// Surface labels are cartographic declarations, never verified pavement.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {generateDepartureLoopsV4} from './departure-loops-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},int=x=>Number.isSafeInteger(x)&&x>0,hex=x=>/^osm-[a-f0-9]{64}$/.test(x??'');
const dk=e=>e.from+':'+e.to+':'+e.wayId;
const pk=e=>e.wayId+':'+Math.min(e.from,e.to)+':'+Math.max(e.from,e.to);
const guards=()=>({surfaceProvenInField:false,roadIdentityProven:false,accessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false});
const schema='R31E-local-road-exclusions-v1',reasons=['UNSUITABLE-SURFACE','UNSUITABLE-ROAD','OTHER-PERSONAL-EXCLUSION'];
const capOK=x=>Number.isFinite(x)&&x>=0&&x<=100;
export const defaultMaxUnreportedPercent=100;
function graphOK(g){ck(g?.profile==='road-exclusion-v4'&&hex(g.sourceDataset)&&g.routingAuthorized===false&&g.navigationAuthorized===false&&g.activationAuthorized===false&&g.routeGuidanceActive===false&&g.nodes instanceof Map&&Array.isArray(g.edges)&&typeof g.transition==='function','GRAPH')}
export function surfaceCategory(e){
 if(e.qualification==='hard-surface-candidate')return 'DECLARED-HARD';
 if(e.qualification==='ordinary-road-surface-unreported'||e.qualification==='cycleway-unknown-official-exception')return 'UNREPORTED';
 if(e.qualification==='cycleway-loose-exception')return 'DECLARED-LOOSE-CYCLEWAY-EXCEPTION';
 // A supposedly admitted edge of unfamiliar qualification must not be used.
 throw Error('UNRECOGNIZED-QUALIFICATION');
}
function physicalSet(g){graphOK(g);return new Set(g.edges.map(pk))}
export function newExclusionLedger(graph){graphOK(graph);ck(!graph.transientProjection,'ORIGINAL-GRAPH-REQUIRED');return {schema,dataset:graph.sourceDataset,revision:0,entries:[]}}
function checkLedger(g,d){
 graphOK(g);ck(!g.transientProjection,'ORIGINAL-GRAPH-REQUIRED');
 ck(d?.schema===schema&&hex(d.dataset)&&Number.isSafeInteger(d.revision)&&d.revision>=0&&Array.isArray(d.entries)&&d.entries.length<=10000,'LEDGER');
 ck(d.dataset===g.sourceDataset,'STALE-SOURCE-REVIEW');
 const known=physicalSet(g),seen=new Set();
 for(const x of d.entries){ck(x&&typeof x.segment==='string'&&known.has(x.segment)&&!seen.has(x.segment)&&reasons.includes(x.reason),'EXCLUSION-ENTRY');seen.add(x.segment)}
 return seen;
}
export function updateExclusion(graph,ledger,{edge,reason,action='EXCLUDE',userConfirmed=false,expectedRevision}={}){
 const seen=checkLedger(graph,ledger);ck(userConfirmed===true&&expectedRevision===ledger.revision&&['EXCLUDE','REMOVE'].includes(action)&&edge&&[edge.from,edge.to,edge.wayId].every(int),'EXPLICIT-REVISION-CONFIRMATION');
 const segment=pk(edge);ck(physicalSet(graph).has(segment),'EXACT-SEGMENT');
 if(action==='EXCLUDE')ck(reasons.includes(reason),'REASON');
 const entries=ledger.entries.filter(x=>x.segment!==segment).map(x=>({...x}));if(action==='EXCLUDE')entries.push({segment,reason});
 if(action==='REMOVE'&&!seen.has(segment))throw Error('NOT-EXCLUDED');
 entries.sort((a,b)=>a.segment.localeCompare(b.segment));
 return {schema,dataset:graph.sourceDataset,revision:ledger.revision+1,entries};
}
export function validateExclusionLedger(graph,ledger){checkLedger(graph,ledger);return {schema,dataset:ledger.dataset,revision:ledger.revision,entries:ledger.entries.map(x=>({segment:x.segment,reason:x.reason}))}}
function filterGraph(graph,excluded,hardOnly=false){
 // Never turn an ambiguous physical link into an apparently unique link by
 // deleting one of its original parallel way identities.
 const physicalWays=new Map();for(const e of graph.edges){const k=Math.min(e.from,e.to)+':'+Math.max(e.from,e.to),ways=physicalWays.get(k)??new Set();ways.add(e.wayId);physicalWays.set(k,ways)}
 const edges=graph.edges.filter(e=>physicalWays.get(Math.min(e.from,e.to)+':'+Math.max(e.from,e.to)).size===1&&!excluded.has(pk(e))&&(!hardOnly||surfaceCategory(e)==='DECLARED-HARD')),allowed=new Map(edges.map(e=>[dk(e),e]));
 const transition=(a,b)=>{const x=allowed.get(dk(a)),y=allowed.get(dk(b));return !!x&&!!y&&graph.transition(x,y)};
 return {...graph,edges,transition,summary:{...graph.summary,directedEdges:edges.length,personalOverlay:true},...guards()};
}
export function applyPersonalExclusions(graph,ledger){return filterGraph(graph,checkLedger(graph,ledger))}
function indexGraph(graph){graphOK(graph);const index=new Map();for(const e of graph.edges){ck([e.from,e.to,e.wayId].every(int)&&!index.has(dk(e))&&graph.nodes.has(e.from)&&graph.nodes.has(e.to),'EDGE');const d=metres(graph.nodes.get(e.from),graph.nodes.get(e.to));ck(d>0&&Number.isFinite(d),'LENGTH');index.set(dk(e),{e,d,category:surfaceCategory(e)})}return index;}
function profile(graph,index,route,cap,excluded){
 ck(route?.activationAuthorized===false&&Array.isArray(route.edges)&&route.edges.length>=3&&Number.isFinite(route.distanceKm)&&route.distanceKm>0,'ROUTE');
 const es=route.edges.map(e=>index.get(dk(e)));ck(es.every(Boolean)&&es[0].e.from===es.at(-1).e.to,'ROUTE-EDGES');
 const n=route.accessEdgeCountEachWay??0;ck(Number.isSafeInteger(n)&&n>=0&&es.length-2*n>=3,'ACCESS');
 const loop=es.slice(n,n?es.length-n:undefined).map(x=>x.e);
 ck(loop[0].from===loop.at(-1).to&&new Set(loop.map(e=>e.from)).size===loop.length&&loop.at(-1).from!==loop[0].to&&graph.transition(loop.at(-1),loop[0]),'LOOP-CLOSURE');
 const stem=es.slice(0,n).map(x=>x.e),back=n?es.slice(-n).map(x=>x.e).reverse():[];
 ck(stem.every((e,i)=>e.from===back[i].to&&e.to===back[i].from&&e.wayId===back[i].wayId)&&new Set(stem.map(e=>e.from)).size===stem.length&&stem.every(e=>!loop.some(x=>x.from===e.from)),'ACCESS-STEM');
 let total=0,hard=0,unreported=0,ordinary=0,loose=0,excludedM=0;
 for(let i=0;i<es.length;i++){const {e,d,category}=es[i];ck(!i||es[i-1].e.from!==e.to&&graph.transition(es[i-1].e,e),'TRANSITION');total+=d;
  if(category==='DECLARED-HARD')hard+=d;else if(category==='UNREPORTED'){unreported+=d;if(e.qualification==='ordinary-road-surface-unreported')ordinary+=d}else loose+=d;
  if(excluded.has(pk(e)))excludedM+=d;
 }
 ck(Math.abs(total/1000-route.distanceKm)<1e-6,'DISTANCE');
 const unknownPercent=100*unreported/total,hardPercent=100*hard/total;
 return {distanceKm:total/1000,declaredHardKm:hard/1000,declaredHardPercent:hardPercent,unreportedKm:unreported/1000,unreportedPercent:unknownPercent,ordinaryUnreportedKm:ordinary/1000,ordinaryUnreportedPercent:100*ordinary/total,looseCyclewayExceptionKm:loose/1000,looseCyclewayExceptionPercent:100*loose/total,maxUnreportedPercent:cap,excludedKm:excludedM/1000,status:excludedM>0?'PERSONAL-EXCLUSION':unknownPercent>cap+1e-9?'UNREPORTED-LIMIT-EXCEEDED':'ELIGIBLE-FOR-REVIEW',...guards()};
}
export function previewRouteSurfaceV4(graph,route,{maxUnreportedPercent=defaultMaxUnreportedPercent,ledger=null}={}){
 ck(capOK(maxUnreportedPercent),'CAP');const excluded=ledger?checkLedger(graph,ledger):new Set();
 return profile(graph,indexGraph(graph),route,maxUnreportedPercent,excluded);
}
export function rankSurfaceCandidatesV4(graph,candidates,{maxUnreportedPercent=defaultMaxUnreportedPercent,ledger=null,targetKm,limit=3,maxOverlap=.7}={}){
 ck(Array.isArray(candidates)&&candidates.length<=200&&capOK(maxUnreportedPercent)&&Number.isFinite(targetKm)&&targetKm>0&&int(limit)&&limit<=20&&Number.isFinite(maxOverlap)&&maxOverlap>=0&&maxOverlap<=1,'PARAMETERS');
 const excluded=ledger?checkLedger(graph,ledger):new Set(),index=indexGraph(graph),counts={},seen=new Set(),review=[];
 for(const route of candidates){
  // Deduplicate exact route arcs; opposite directions may have different access constraints.
  const key=route.edges.map(dk).join('|');if(seen.has(key))continue;seen.add(key);
  const surface=profile(graph,index,route,maxUnreportedPercent,excluded);counts[surface.status]=(counts[surface.status]??0)+1;
  if(surface.status!=='ELIGIBLE-FOR-REVIEW')continue;
  const n=route.accessEdgeCountEachWay??0;ck(Number.isSafeInteger(n)&&n>=0&&n*2<route.edges.length,'ACCESS');
  const es=route.edges.slice(n,n?route.edges.length-n:undefined),physical=new Map(es.map(e=>[pk(e),index.get(dk(e)).d]));
  review.push({route,surface,physical,cycleM:[...physical.values()].reduce((a,b)=>a+b,0)});
 }
 review.sort((a,b)=>b.surface.declaredHardPercent-a.surface.declaredHardPercent||a.surface.unreportedPercent-b.surface.unreportedPercent||Math.abs(a.route.distanceKm-targetKm)-Math.abs(b.route.distanceKm-targetKm)||(a.route.mainRoadKm??0)-(b.route.mainRoadKm??0));
 const chosen=[];
 for(const r of review){
  if(chosen.length>=limit)break;
  if(chosen.every(s=>[...r.physical].reduce((n,[k,d])=>n+(s.physical.has(k)?d:0),0)/Math.min(r.cycleM,s.cycleM)<=maxOverlap+1e-12))chosen.push(r);
 }
 return {status:chosen.length?'CANDIDATES-FOR-REVIEW':'NO-CANDIDATE-IN-TESTED-POOL',counts,evaluated:seen.size,candidates:chosen.map(({route,surface})=>({...route,surface,...guards()})),exhaustive:false,...guards()};
}
// Two bounded searches: declared-hard-only plus the full admissible overlay.
// This avoids relying only on the old class-ranked shortlist. Do not claim exhaustive search.
export function generateSurfacePreferredLoopsV4(graph,{ledger=newExclusionLedger(graph),maxUnreportedPercent=defaultMaxUnreportedPercent,departureNode=null,minKm=10,maxKm=100,targetKm=(minKm+maxKm)/2,limit=3,maxOverlap=.7,maxWorkPerPass=3000000,maxAccessWork=500000,rootWaypoints=true,signal}={}){
 ck(capOK(maxUnreportedPercent)&&int(maxWorkPerPass)&&int(maxAccessWork),'PARAMETERS');const excluded=checkLedger(graph,ledger),full=filterGraph(graph,excluded),hard=filterGraph(graph,excluded,true);
 const passes=[],candidates=[];
 for(const [name,g] of [['DECLARED-HARD',hard],['ADMISSIBLE',full]]){
  if(signal?.aborted)return {status:'INTERRUPTED',candidates:[],...guards()};
  if(name==='ADMISSIBLE'&&hard.edges.length===full.edges.length)continue;
  const r=departureNode===null?generateLoopsV4(g,{minKm,maxKm,targetKm,limit:20,maxOverlap:1,maxWork:maxWorkPerPass,rootWaypoints,signal}):generateDepartureLoopsV4(g,{departureNode,minKm,maxKm,targetKm,limit:20,maxOverlap:1,maxWork:maxWorkPerPass,maxAccessWork,rootWaypoints,signal});
  passes.push({name,edges:g.edges.length,candidates:r.candidates.length,limited:r.summary?.limited??r.loopSearchLimited??false,reason:r.reason??null});
  if(signal?.aborted)return {status:'INTERRUPTED',candidates:[],...guards()};
  candidates.push(...r.candidates);
 }
 const ranked=rankSurfaceCandidatesV4(graph,candidates,{ledger,maxUnreportedPercent,targetKm,limit,maxOverlap});
 return {...ranked,passes,maxUnreportedPercent,excludedSegments:excluded.size,...guards()};
}

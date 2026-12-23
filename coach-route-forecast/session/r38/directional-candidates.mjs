// R38H. Adapter of the historical C45 engine, not a second navigator.
// Exact V4 source bytes captured during the existing R32Q pinned binding.
// Candidate observations only. Never emits a direction to a rider or audio.
import {bindSelectedRouteWithSearchV4} from '../r32q/source-binding.mjs';
import {rebuildV4FromPacks} from '../../../coach-route-choice/policy-v4/pack-v4.mjs';
import {buildTrace} from '../r32n/navigation-observation.mjs';
import {metres} from '../../../coach-route-weather/legacy/gpx.mjs';
import {analyzeJunctions} from './legacy/h6g3g6c45-manoeuvres.mjs';
const flags=()=>({navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,routeChanged:false,terrainValidated:false,sourceClosureProven:false});
const refuse=(status,extra={})=>({status,candidates:[],...extra,...flags()});
const R=6371000,rad=Math.PI/180;
const types=new Set(['intersection','bifurcation','rond_point']);
export async function prepareDirectionalCandidatesV4(options={}){
 if(options.explicit!==true||typeof options.catalog?.readPack!=='function')return refuse('SOURCE-REVIEW');
 let input;try{input={...options,item:structuredClone(options.item),selectedEdges:options.selectedEdges===undefined?undefined:structuredClone(options.selectedEdges),axis:options.axis===undefined?undefined:structuredClone(options.axis)}}catch{return refuse('SOURCE-REVIEW')}
 const raws=[],catalog={readPack:async(revision,id)=>{
  const row=await input.catalog.readPack(revision,id);
  if(row&&typeof row.raw==='string'){const raw=row.raw;raws.push(raw);return {raw}}
  return row;
 }};
 let binding;try{binding=await bindSelectedRouteWithSearchV4({...input,catalog})}
 catch{return refuse(input.signal?.aborted?'INTERRUPTED':'SOURCE-REVIEW')}
 if(binding.status!=='V4-TRACE-BOUND-CANDIDATE'||!binding.matched||!binding.mapVerified||!binding.traceVerified)return refuse('TRACE-NOT-BOUND',{bindingStatus:binding.status});
 if(input.signal?.aborted)return refuse('INTERRUPTED');
 try{
  const {source,graph}=await rebuildV4FromPacks(raws,{includeSource:true});
  if(input.signal?.aborted)return refuse('INTERRUPTED');
  // No inference of omitted roads. Incomplete/large local sets remain unknown.
  if(!source||source.ways.length>10000||source.nodes.length>40000||source.ways.reduce((n,w)=>n+w.nodes.length,0)>50000||input.item.segments[0].length>10000)return refuse('PILOT-BUDGET');
  if(graph.summary.unresolved!==0)return refuse('RESTRICTIONS-UNRESOLVED');
  const nodes=new Map(source.nodes.map(n=>[n.id,n]));
  const ways=[];
  for(const w of source.ways){
   if(input.signal?.aborted)return refuse('INTERRUPTED');
   const geometry=w.nodes.map(id=>nodes.get(id));
   if(geometry.some(n=>!n))return refuse('SOURCE-INCOMPLETE');
   ways.push({...w,geometry:geometry.map(n=>({lat:n.lat,lon:n.lon}))});
  }
  // Old C453 model uses geodesic distance and local equirectangular XY.
  // Current R32N progress is Lambert93; convert by original segment and
  // interpolation, never compare the two cumulative distances directly.
  const item=input.item,trace=buildTrace(item),p=item.segments[0],origin=p[0],m={origin,edges:[],km:0};
  const xy=v=>[(v.lon-origin.lon)*R*rad*Math.cos(origin.lat*rad),(origin.lat-v.lat)*R*rad];
  const byIndex=new Map(trace.segments.map(s=>[s.i,s]));
  for(let i=1;i<p.length;i++){
   const k=metres(p[i-1],p[i])/1000;
   if(k<=1e-8||!byIndex.has(i-1))return refuse('CHAINAGE-REVIEW');
   m.edges.push({a:xy(p[i-1]),b:xy(p[i]),k0:m.km,k1:m.km+k,i:i-1});m.km+=k;
  }
  const along=k=>{
   const e=m.edges.find(e=>e.k0<=k&&k<=e.k1),s=e&&byIndex.get(e.i);
   return s?s.start+(k-e.k0)/(e.k1-e.k0)*s.len:null;
  };
  const old=analyzeJunctions(m,{elements:ways});
  if(input.signal?.aborted)return refuse('INTERRUPTED');
  if(old.state!=='analyse_locale')return refuse('CANDIDATE-REVIEW');
  const candidates=[];
  for(const e of old.events){
   const startM=along(e.km),endM=e.endKm===undefined?startM:along(e.endKm);
   if(!Number.isFinite(startM)||!Number.isFinite(endM)||endM<startM||!types.has(e.type))return refuse('CHAINAGE-REVIEW');
   if(e.type==='rond_point'?!(Number.isSafeInteger(e.exit)&&e.exit>=1):!['gauche','droite'].includes(e.side))return refuse('CANDIDATE-REVIEW');
   candidates.push({id:e.id,type:e.type,startM,endM,side:e.side??null,exit:e.exit??null,qualified:false});
  }
  return {status:'CANDIDATES-ONLY',bindingId:binding.bindingId,source:'V4-PINNED-C45',candidates,ambiguous:old.ambiguous,roundaboutsRejected:old.roundaboutsRejected,traceLengthM:trace.total,...flags()};
 }catch{return refuse('CANDIDATE-REVIEW')}
}

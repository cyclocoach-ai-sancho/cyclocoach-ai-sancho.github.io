// Offline cartographic working windows. Geometry/pack checks only; no routing activation.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {verifyStage,verifyNext} from './stages-v1.mjs';
import {verifySource} from './import-v1.mjs';
import {verifyPack,buildCandidateGraph,validBox} from '../../coach-route-choice/legacy/package.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)}, guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,networkCompletenessProven:false,offlineGuidanceReady:false});
const finite=Number.isFinite,eq=(a,b)=>a.lat===b.lat&&a.lon===b.lon&&a.ele===b.ele;
const point=p=>p&&finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180;
const intersect=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
const expand=(box,p)=>[Math.min(box[0],p.lat),Math.min(box[1],p.lon),Math.max(box[2],p.lat),Math.max(box[3],p.lon)];
function bufferBox(box,marginM){
 const dlat=marginM/110000,lo=box[0]-dlat,hi=box[2]+dlat,lat=Math.max(Math.abs(lo),Math.abs(hi));ck(lat<89,'ZONE-HORS-PROJECTION');
 const dlon=marginM/(110000*Math.cos(lat*Math.PI/180));const out=[lo,box[1]-dlon,hi,box[3]+dlon];ck(validBox(out),'ZONE-ANTIMERIDIEN-OU-LIMITE');return out;
}
// Exact coverage of a non-degenerate requested rectangle by the union of advertised boxes.
// This is NOT a completeness or road safety guarantee.
export function coversBox(box,boxes){
 ck(validBox(box)&&Array.isArray(boxes)&&boxes.every(validBox),'ZONE');const [south,west,north,east]=box;
 const clipped=boxes.filter(b=>intersect(box,b)).map(b=>[Math.max(south,b[0]),Math.max(west,b[1]),Math.min(north,b[2]),Math.min(east,b[3])]);
 const ys=[...new Set([south,north,...clipped.flatMap(b=>[b[0],b[2]])])].sort((a,b)=>a-b);
 for(let i=1;i<ys.length;i++){if(ys[i]===ys[i-1])continue;const intervals=clipped.filter(b=>b[0]<=ys[i-1]&&ys[i]<=b[2]).map(b=>[b[1],b[3]]).sort((a,b)=>a[0]-b[0]);let end=west;for(const [a,b] of intervals){if(a>end)break;end=Math.max(end,b);if(end>=east)break}if(end<east)return false}
 return true;
}
// Stages are read one at a time. Windows overlap at the exact shared GPX point, never across a break.
export async function* planWindows(stages,{targetM=12000,maxPoints=4000,marginM=2000}={}){
 ck(finite(targetM)&&targetM>=250&&targetM<=50000&&Number.isSafeInteger(maxPoints)&&maxPoints>=2&&maxPoints<=20000&&finite(marginM)&&marginM>=100&&marginM<=5000,'ZONE-PARAMETRES');
 let previousStage=null,index=0;
 for await(const stage of stages){const b=await verifyStage(stage);if(previousStage){await verifyNext(previousStage,stage)}else ck(b.index===0&&b.reason==='DEPART'&&b.firstOrdinal===0,'DEPART');
  ck(b.points.every(point),'ZONE-COORDONNEES');let start=0,box=[b.points[0].lat,b.points[0].lon,b.points[0].lat,b.points[0].lon],distanceM=0;
  let reason=b.reason;
  const make=end=>({schema:'CCAI-zone-window-v1',index:index++,originalDigest:b.originalDigest,stageIndex:b.index,stageDigest:stage.sha,reason,firstOrdinal:b.firstOrdinal+start,lastOrdinal:b.firstOrdinal+end,first:b.points[start],last:b.points[end],pointCount:end-start+1,distanceM,marginM,bbox:bufferBox(box,marginM),...guard()});
  for(let i=1;i<b.points.length;i++){const a=b.points[i-1],p=b.points[i],d=metres(a,p);ck(d<=250&&Math.abs(a.lon-p.lon)<180,'ZONE-LACUNE-OU-ANTIMERIDIEN');
   if(i>start+1&&(distanceM+d>targetM||i-start>=maxPoints)){yield make(i-1);start=i-1;box=[a.lat,a.lon,a.lat,a.lon];distanceM=0;reason='CONTINUITE-TECHNIQUE'}
   box=expand(box,p);distanceM+=d;
  }
  yield make(b.points.length-1);previousStage=stage;
 }
}
export async function* windowsFromJourney(store,id,options={}){
 const proof=await verifySource(store,id,{signal:options.signal});const meta=await store.meta(id);ck(meta?.status==='stored'&&meta.tailDigest&&proof.stageCount===meta.stageCount,'IMPORT-INCOMPLET');
 async function* read(){for(let i=0;i<meta.stageCount;i++){ck(!options.signal?.aborted,'ZONE-INTERROMPUE');yield await store.readStage(id,i)}}
 yield* planWindows(read(),options);
}
function nearSeam(graph,p,radius){
 const map=new Map();for(const e of graph.edges){const a=graph.nodes.get(e.from),b=graph.nodes.get(e.to);if(Math.min(metres(p,a),metres(p,b))>radius)continue;
  const key=[e.wayId,e.from,e.to].join(':');map.set(key,JSON.stringify([a.lat,a.lon,b.lat,b.lon,e.qualification,e.elevationGain]));}
 return map;
}
// Provider yields raw, already locally available pack strings for the requested box only.
// Working-set byte limits are per window; no global kilometre or pack count cap.
export async function* reviewWindows(windows,provider,{maxWindowBytes=32*1024*1024,maxPacks=64,seamRadiusM=500,signal}={}){
 ck(typeof provider==='function'&&Number.isSafeInteger(maxWindowBytes)&&maxWindowBytes>0&&Number.isSafeInteger(maxPacks)&&maxPacks>0&&maxPacks<=128&&finite(seamRadiusM)&&seamRadiusM>0&&seamRadiusM<=2000,'ZONE-PARAMETRES');
 let prev=null,expectedIndex=0;
 for await(const w of windows){
  ck(!signal?.aborted,'ZONE-INTERROMPUE');ck(w?.schema==='CCAI-zone-window-v1'&&w.index===expectedIndex++&&validBox(w.bbox)&&point(w.first)&&point(w.last),'ZONE');
  const continuous=w.reason==='CONTINUITE-TECHNIQUE';if(continuous)ck(prev&&prev.window.originalDigest===w.originalDigest&&prev.window.lastOrdinal===w.firstOrdinal&&eq(prev.window.last,w.first),'ZONE-FRONTIERE');else if(prev)ck(['SEGMENT-EXPLICITE','LACUNE'].includes(w.reason)&&prev.window.originalDigest===w.originalDigest&&w.firstOrdinal===prev.window.lastOrdinal+1,'ZONE-FRONTIERE');else ck(w.reason==='DEPART'&&w.firstOrdinal===0,'ZONE-DEPART');
  const bodies=[],packs=[],ids=new Set();let bytes=0,graph=null,error=null,covered=false;
  try{
   for await(const raw of provider(w)){ck(!signal?.aborted,'ZONE-INTERROMPUE');ck(packs.length<maxPacks&&typeof raw==='string'&&raw.length<=maxWindowBytes-bytes,'ZONE-BUDGET');
    const v=await verifyPack(raw,{maxBytes:Math.min(16*1024*1024,maxWindowBytes-bytes)});ck(intersect(w.bbox,v.meta.bbox)&&!ids.has(v.meta.id),'ZONE-PAQUET');ids.add(v.meta.id);bytes+=v.meta.bytes;packs.push(v.meta);bodies.push(v.body)}
   if(packs.length){covered=coversBox(w.bbox,packs.map(p=>p.bbox));graph=buildCandidateGraph(bodies)}
  }catch(e){if(signal?.aborted)throw e;error=e.message;graph=null;covered=false}
  const version=graph?JSON.stringify([packs[0].dataset,packs[0].snapshot,packs[0].source,packs[0].profile]):null;
  let seam={status:continuous?'NON-VERIFIEE':prev?'RUPTURE-EXPLICITE':'DEPART',sharedDirectedEdges:0,conflicts:0};
  if(continuous&&graph&&prev.version){if(prev.version!==version)seam.status='VERSIONS-DIFFERENTES';else{const entry=nearSeam(graph,w.first,seamRadiusM);for(const [k,v] of entry){if(prev.exit.has(k)){if(prev.exit.get(k)===v)seam.sharedDirectedEdges++;else seam.conflicts++}}seam.status=seam.conflicts?'CONFLIT':seam.sharedDirectedEdges?'CANDIDATS-COMMUNS':'AUCUNE-ARETE-COMMUNE'}}
  const status=error?'REVIEW-PAQUETS':!packs.length?'CARTE-ABSENTE':!covered?'COUVERTURE-PARTIELLE':!graph.edges.length?'AUCUNE-ARETE-ADMISSIBLE':'EMPRISE-COUVERTE';
  const exit=graph?nearSeam(graph,w.last,seamRadiusM):new Map();
  prev={window:w,version,exit};
  yield {window:w,status,error,advertisedBoxCovered:covered,packs:packs.map(p=>({id:p.id,sha256:p.sha256,bytes:p.bytes,bbox:p.bbox,dataset:p.dataset,snapshot:p.snapshot})),encodedBytes:bytes,directedEdges:graph?.edges.length??0,seam,...guard()};
  // The graph is not returned or retained across windows, only nearby seam references.
 }
}

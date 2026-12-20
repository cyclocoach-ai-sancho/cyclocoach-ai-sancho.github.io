// Diagnostic only. No storage reservation, routing qualification or national projection.
import {reviewWindows} from './zone-windows-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const MiB=1048576;
export async function summarizeCorridorReviews(reviews){
 const unique=new Map(),lengths={},counts={};let distanceM=0,coveredM=0,peakWindowPackBytes=0,windows=0,marginM=null,originalDigest=null,allCovered=true,revision=null;
 for await(const r of reviews){
  const w=r?.window;ck(w?.index===windows++&&Number.isFinite(w.distanceM)&&w.distanceM>=0&&Number.isFinite(w.marginM)&&w.marginM>0,'FENETRE');
  if(marginM===null){marginM=w.marginM;originalDigest=w.originalDigest}
  ck(w.marginM===marginM&&w.originalDigest===originalDigest,'CORRIDOR-MELANGE');
  ck(['EMPRISE-COUVERTE','COUVERTURE-PARTIELLE','CARTE-ABSENTE','AUCUNE-ARETE-ADMISSIBLE','REVIEW-PAQUETS'].includes(r.status)&&Array.isArray(r.packs),'CONTROLE');
  distanceM+=w.distanceM;lengths[r.status]=(lengths[r.status]??0)+w.distanceM;counts[r.status]=(counts[r.status]??0)+1;
  if(r.status==='EMPRISE-COUVERTE'&&r.advertisedBoxCovered===true)coveredM+=w.distanceM;else allCovered=false;
  let bytes=0;const local=new Set();
  for(const p of r.packs){ck(typeof p.id==='string'&&!local.has(p.id)&&Number.isSafeInteger(p.bytes)&&p.bytes>0&&/^[a-f0-9]{64}$/.test(p.sha256),'PAQUET');local.add(p.id);bytes+=p.bytes;const rev=JSON.stringify([p.dataset,p.snapshot]);if(revision===null)revision=rev;ck(revision===rev,'REVISION-MELANGEE');
   const signature=JSON.stringify([p.dataset,p.snapshot,p.sha256,p.bytes,p.bbox]);ck(!unique.has(p.id)||unique.get(p.id).signature===signature,'PAQUET-CONFLIT');unique.set(p.id,{bytes:p.bytes,signature});}
  ck(bytes===r.encodedBytes,'OCTETS');peakWindowPackBytes=Math.max(peakWindowPackBytes,bytes);
 }
 ck(windows>0&&distanceM>0,'CORRIDOR-VIDE');
 const uniquePackBytes=[...unique.values()].reduce((s,p)=>s+p.bytes,0);
 return {windows,marginM,distanceM,coveredM,coveredFraction:coveredM/distanceM,statusLengthsM:lengths,statusCounts:counts,uniquePackCount:unique.size,uniquePackBytes,peakWindowPackBytes,
  // Descriptive normalization only; short / incomplete cases are not normalizable.
  normalizedPackMiBPer100Km:allCovered&&distanceM>=100000?uniquePackBytes/MiB*100000/distanceM:null,
  allWindowsCovered:allCovered,projectionAllowed:false,quotaGuaranteed:false,networkCompletenessProven:false,navigationAuthorized:false,activationAuthorized:false};
}
export function measureCorridor(windows,provider,options){return summarizeCorridorReviews(reviewWindows(windows,provider,options))}
// Proposed JSON serialization of the existing in-memory spatial index, not an installed
// index or a measurement of browser storage/heap. Coordinates and edges stay local.
export function measureCandidateIndex(index){
 ck(index?.xy instanceof Map&&Array.isArray(index.edges)&&index.adj instanceof Map&&index.grid instanceof Map,'INDEX');
 const serialized=JSON.stringify({schema:'candidate-index-size-probe-v1',nodes:[...index.xy],edges:index.edges.map(({a,b,...e})=>e),adj:[...index.adj].map(([k,es])=>[k,es.map(e=>e.id)]),grid:[...index.grid].map(([k,es])=>[k,es.map(e=>e.id)])});
 return {candidateJsonBytes:new TextEncoder().encode(serialized).byteLength,nodes:index.xy.size,directedEdges:index.edges.length,cells:index.grid.size,persisted:false,heapMeasured:false,activationAuthorized:false};
}

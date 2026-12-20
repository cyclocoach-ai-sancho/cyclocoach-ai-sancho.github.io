// Verified single-window preparation. Candidate search is passive, never active guidance.
import {verifyPack,buildCandidateGraph,segmentCovered,validBox} from '../../coach-route-choice/legacy/package.mjs';
import {coversBox} from './zone-windows-v1.mjs';
import {revisionKey} from './map-catalog-v1.mjs';
import {localRejoin,directedKey} from './local-rejoin-v1.mjs';
const prepared=new WeakMap();
const ck=(b,m)=>{if(!b)throw Error(m)};
const intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
export async function prepareSingleWindow(w,pinned,{signal,maxBytes=32*1024*1024,maxPacks=64}={}){
 ck(w?.schema==='CCAI-zone-window-v1'&&validBox(w.bbox)&&w.pointCount>=2&&w.distanceM>0&&pinned?.state&&typeof pinned.forWindow==='function'&&Number.isSafeInteger(maxBytes)&&maxBytes>0&&Number.isSafeInteger(maxPacks)&&maxPacks>0&&maxPacks<=128,'FENETRE-PARAMETRES');
 const bodies=[],boxes=[],ids=new Set();let bytes=0;
 for await(const raw of pinned.forWindow(w)){
  ck(!signal?.aborted&&ids.size<maxPacks&&typeof raw==='string'&&raw.length<=maxBytes-bytes,'FENETRE-BUDGET-OU-INTERRUPTION');
  const {body,meta}=await verifyPack(raw,{maxBytes:Math.min(16*1024*1024,maxBytes-bytes)});
  ck(await revisionKey(meta)===pinned.state.key&&intersects(w.bbox,meta.bbox)&&!ids.has(meta.id),'FENETRE-REVISION');
  ids.add(meta.id);boxes.push(meta.bbox);bodies.push(body);bytes+=meta.bytes;
 }
 ck(!signal?.aborted&&coversBox(w.bbox,boxes),'ZONE-NON-COUVERTE');const graph=buildCandidateGraph(bodies);
 const edges=new Map(graph.edges.filter(e=>segmentCovered(graph.nodes.get(e.from),graph.nodes.get(e.to),[w.bbox])).map(e=>[directedKey(e),e]));ck(edges.size,'FENETRE-SANS-ARETE');
 const cap=Object.freeze({packCount:ids.size,encodedBytes:bytes,advertisedBoxCovered:true,revision:pinned.state.key,generation:pinned.state.generation,networkCompletenessProven:false,navigationAuthorized:false,activationAuthorized:false,routingAuthorized:false});prepared.set(cap,{window:structuredClone(w),nodes:graph.nodes,edges,revision:cap.revision,generation:cap.generation});return cap;
}

export async function verifySingleWindow(w,pinned,options){const cap=await prepareSingleWindow(w,pinned,options);return {packCount:cap.packCount,encodedBytes:cap.encodedBytes,advertisedBoxCovered:true,networkCompletenessProven:false,navigationAuthorized:false,activationAuthorized:false,routingAuthorized:false}}
export function singleObservationEvidence(cap){const p=prepared.get(cap);ck(p,'FENETRE-GRAPHE');return {window:structuredClone(p.window),roads:[...p.edges.values()].map(e=>({from:e.from,to:e.to,wayId:e.wayId,a:{lat:p.nodes.get(e.from).lat,lon:p.nodes.get(e.from).lon},b:{lat:p.nodes.get(e.to).lat,lon:p.nodes.get(e.to).lon}})),revision:p.revision,generation:p.generation,navigationAuthorized:false}}
export function rejoinSingle(cap,request){const p=prepared.get(cap);ck(p,'FENETRE-GRAPHE');return localRejoin(p,request)}

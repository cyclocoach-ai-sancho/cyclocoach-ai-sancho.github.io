// R38N — approved Antoine source, read-only and local. No new storage or TTS.
import {inspectPack} from '../../supplement/voice/core.mjs';
import {expected} from '../../supplement/voice/catalogue.mjs';
import {fingerprint,unpack} from '../../supplement/container.mjs';
import {APPROVED_HASH,readCandidate} from '../../coach-route-forecast/session/r32m/private-voice.mjs';
const approved=new WeakMap();
const texts=new Map(expected.filter(e=>/^(?:(?:\d+-)?(?:bifurcation-)?(?:gauche|droite)|hydratation)$/.test(e.id)).map(e=>[e.id,e.text]));
export function directionText(id){return id!=='hydratation'?texts.get(id)??null:null}
export const directionIds=Object.freeze([...texts.keys()].filter(x=>x!=='hydratation'));
export async function inspectApprovedDirectionFile(blob,{explicit=false,active=()=>true}={}){
 if(!explicit||!active()||!(blob instanceof Blob)||blob.size<44||blob.size>65_000_000)throw Error('VOIX-REVIEW');
 const data=await inspectPack(await blob.arrayBuffer());
 if(!active()||data.hash!==APPROVED_HASH||data.count!==152||data.profile!=='fr-CA-AntoineNeural')throw Error('VOIX-REVIEW');
 const clips=new Map(),durations={};
 for(const id of texts.keys()){
  const clip=data.clips.get(id),seconds=(clip?.size-44)/96000;
  if(!(clip instanceof Blob)||clip.type!=='audio/wav'||!Number.isFinite(seconds)||seconds<.05||seconds>8)throw Error('CLIP-REVIEW');
  clips.set(id,clip);durations[id]=seconds;
 }
 const ticket=Object.freeze({status:'VERIFIED',profile:data.profile,count:data.count,hash:data.hash,directionCount:directionIds.length,durations:Object.freeze(durations)});
 approved.set(ticket,clips);return ticket;
}
export async function loadApprovedDirections({explicit=false,idb=globalThis.indexedDB,active=()=>true}={}){
 if(!explicit||!active())return null;
 try{
  const record=await readCandidate({explicit,idb});
  if(record?.schema!=='R22Q-stage-v1'||!active()||await fingerprint(record.blob,active)!==record.digest)throw Error('INTEGRITE');
  const payload=await unpack(record.blob,{active}),voices=payload.entries.filter(e=>e.kind==='voice');
  if(voices.length!==1||voices[0].key!=='antoine')throw Error('VOIX');
  return await inspectApprovedDirectionFile(voices[0].blob,{explicit,active});
 }catch{return null}
}
// A copied status, metadata or forged hash cannot authorize audio.
export function approvedStudyClips(ticket,ids){
 const clips=approved.get(ticket);
 if(!clips||!Array.isArray(ids)||ids.length===0||ids.length>texts.size||ids.some(id=>!clips.has(id)))return null;
 return new Map([...new Set(ids)].map(id=>[id,clips.get(id)]));
}

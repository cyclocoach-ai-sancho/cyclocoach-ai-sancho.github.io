// Passive session coordinator. Sequential windows, version pinning, durable confirmed ordinals.
import {windowsFromJourney} from './zone-windows-v1.mjs';
import {preparePair} from './zone-rejoin-v1.mjs';
import {createPairObserver,createSingleWindowObserver} from './zone-observation-v1.mjs';
import {prepareSingleWindow} from './zone-single-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},guard=()=>({navigationAuthorized:false,routingAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const continuous=(a,b)=>a&&b&&b.reason==='CONTINUITE-TECHNIQUE'&&b.firstOrdinal===a.lastOrdinal&&b.index===a.index+1;
const contains=(w,o)=>w&&o>=w.firstOrdinal&&o<=w.lastOrdinal;
// One source replay on opening, then constant sequential lookahead. No all-window list.
export async function locatePair(iterator,anchor,{allowSingle=false}={}){
 let previous=null,current=null,next=null;
 const take=async()=>{const r=await iterator.next();return r.done?null:r.value};
 current=await take();next=await take();
 while(current){
  if(contains(current,anchor)){
   // At an exact shared boundary use the following window if it has a successor.
   if(anchor===current.lastOrdinal&&continuous(current,next)){const third=await take();if(continuous(next,third))return {first:next,second:third,lookahead:await take()};
    return {first:current,second:next,lookahead:third}}
   if(continuous(current,next))return {first:current,second:next,lookahead:await take()};
   if(continuous(previous,current))return {first:previous,second:current,lookahead:next};
   if(allowSingle)return {first:current,second:null,lookahead:next};
   throw Error('SESSION-SANS-PAIRE-CONTINUE')
  }
  previous=current;current=next;next=await take();
 }
 throw Error('SESSION-ANCRE-HORS-TRACE');
}
// Explicit break only: exact prior checkpoint at end, no arbitrary skip or inferred gap.
export async function locateAfterExplicitBreak(iterator,anchor){
 const take=async()=>{const r=await iterator.next();return r.done?null:r.value};let prior=await take(),next=await take();
 while(prior&&next){
  if(prior.lastOrdinal===anchor&&next.firstOrdinal===anchor+1){
   ck(next.reason==='SEGMENT-EXPLICITE','SESSION-LACUNE-NON-QUALIFIEE');const third=await take();
   if(continuous(next,third))return {first:next,second:third,lookahead:await take()};
   return {first:next,second:null,lookahead:third}
  }
  prior=next;next=await take();
 }
 throw Error('SESSION-RUPTURE-NON-ATTEINTE')
}
export async function openLongSession({store,id,catalog,bindings,mapRevision,explicit=false,targetM=12000,maxPoints=4000,marginM=2000,resumeExplicitBreak=false,signal}={}){
 ck(explicit===true&&!signal?.aborted,'SESSION-CONSENTEMENT');const m=await store.meta(id);ck(m?.status==='stored','SESSION-IMPORT');
 const pinned=await catalog.provider(mapRevision);ck(pinned.state,'SESSION-CARTE-ABSENTE');
 const requested={schema:'CCAI-long-session-binding-v1',journey:id,originalDigest:m.originalDigest,tailDigest:m.tailDigest,mapRevision,mapGeneration:pinned.state.generation,targetM,maxPoints,marginM};
 const old=await bindings.read(id);if(old)ck(Object.entries(requested).every(([k,v])=>old[k]===v),'SESSION-PREPARATION-MODIFIEE');
 const saved=await store.readProgress(id);if(saved)ck(saved.token.originalDigest===m.originalDigest&&saved.token.requiresPositionReconfirmation===true,'SESSION-REPRISE');
 ck(!resumeExplicitBreak||resumeExplicitBreak===true&&old&&saved,'SESSION-RUPTURE-CONSENTEMENT');
 const anchor=saved?.token.ordinal??0,iterator=windowsFromJourney(store,id,{targetM,maxPoints,marginM,signal})[Symbol.asyncIterator]();
 let pair,observer,revision=saved?.revision??0,lastSaved=saved?.token.ordinal??-1,lastConfirmed=null,lastSaveNow=null,blocked=null,busy=false,closed=false,fresh=false,pendingBreak=resumeExplicitBreak===true;
 try{pair=pendingBreak?await locateAfterExplicitBreak(iterator,anchor):await locatePair(iterator,anchor,{allowSingle:true});const localAnchor=pendingBreak?pair.first.firstOrdinal:anchor;if(pair.second){const cap=await preparePair(pair.first,pair.second,pinned,{signal});observer=await createPairObserver(cap,store,id,{anchorOrdinal:localAnchor,allowSecondAnchor:localAnchor>pair.first.lastOrdinal})}else{const cap=await prepareSingleWindow(pair.first,pinned,{signal});observer=await createSingleWindowObserver(pair.first,store,id,{anchorOrdinal:localAnchor,cap})}await bindings.bind(requested,{explicit:true})}catch(e){await iterator.return?.();throw e}
 const position=()=>({firstWindow:pair.first.index,secondWindow:pair.second?.index??null,pendingExplicitBreak:pendingBreak,checkpointOrdinal:lastSaved<0?null:lastSaved,checkpointRevision:revision,requiresPositionReconfirmation:!fresh,blocked,closed});
 const output=(mode,extra={})=>({mode,session:position(),...guard(),...extra});
 async function persist(now,force=false){
  if(lastConfirmed===null||lastConfirmed<=lastSaved)return;
  if(!force&&lastSaveNow!==null&&now-lastSaveNow<30000)return;
  const w=contains(pair.second,lastConfirmed)?pair.second:pair.first;ck(contains(w,lastConfirmed),'SESSION-POSITION');
  const r=await store.saveProgress(id,w.stageIndex,lastConfirmed,{explicit:true,expectedRevision:revision});
  ck(r?.revision===revision+1&&r.token.ordinal===lastConfirmed&&r.token.requiresPositionReconfirmation===true,'SESSION-SAUVEGARDE');
  revision=r.revision;lastSaved=r.token.ordinal;lastSaveNow=now;pendingBreak=false;
 }
 async function observe(raw,now=Date.now()){
  if(busy)return output('SESSION-OCCUPEE');if(closed||blocked)return output(blocked??'SESSION-FERMEE');if(signal?.aborted){blocked='SESSION-INTERROMPUE';fresh=false;return output(blocked)}
  busy=true;
  try{
   const r=observer.observe(raw,now),on=['SUR-TRACE','FENETRE-SUIVANTE-CANDIDATE','FIN-FENETRE-CANDIDATE'].includes(r.mode);
   fresh=on;if(!on)return output(r.mode,{observation:r});
   const ordinal=r.state.confirmedOrdinal;ck(Number.isSafeInteger(ordinal)&&(lastConfirmed===null||ordinal>=lastConfirmed),'SESSION-PROGRESSION');lastConfirmed=ordinal;
   const entered=pair.second&&ordinal>=pair.second.firstOrdinal,handoff=entered&&continuous(pair.second,pair.lookahead),end=(pair.second??pair.first).lastOrdinal;
   await persist(now,handoff||ordinal>=end||pendingBreak);
   if(handoff){
    // Persist first, prepare the next pair, discard old observer; never reuse an old candidate.
    const first=pair.second,second=pair.lookahead;const cap=await preparePair(first,second,pinned,{signal});
    const nextObserver=await createPairObserver(cap,store,id,{anchorOrdinal:ordinal});
    const next=await iterator.next();pair={first,second,lookahead:next.done?null:next.value};observer=nextObserver;fresh=false;
    return output('PAIRE-SUIVANTE-A-RECONFIRMER',{transition:true})
   }
   if(ordinal>=end)return output(pair.lookahead?(pair.lookahead.reason==='LACUNE'?'LACUNE-A-QUALIFIER':'RUPTURE-A-CONFIRMER'):'FIN-TRACE-CANDIDATE',{observation:r});
   if(!pair.second)return output('FENETRE-UNIQUE-PASSIVE',{observation:r});
   if(entered)return output(pair.lookahead?'RUPTURE-SUIVANTE':'DERNIERE-FENETRE',{observation:r});
   return output(r.mode,{observation:r})
  }catch(e){blocked='REVIEW-SESSION';fresh=false;observer.reset();return output(blocked,{reason:e.message})}
  finally{busy=false}
 }
 async function pause(now=Date.now()){
  if(busy)return output('SESSION-OCCUPEE');if(closed)return output('SESSION-FERMEE');busy=true;
  try{if(!blocked)await persist(now,true);closed=true;fresh=false;observer.reset();await iterator.return?.();return output(blocked??'SESSION-PAUSE')}
  catch(e){blocked='REVIEW-SAUVEGARDE';closed=true;fresh=false;observer.reset();await iterator.return?.();return output(blocked,{reason:e.message})}finally{busy=false}
 }
 return {observe,pause,get state(){return position()},...guard()}
}

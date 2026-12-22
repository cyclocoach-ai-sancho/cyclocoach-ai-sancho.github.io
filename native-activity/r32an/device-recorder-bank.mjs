// R32U DEVICE contract, restricted to the isolated local integration bank.
import {limits,validId,validateHeader} from '../r32r/journal.mjs';
import {createClock} from '../../clock/paris-clock-v1.mjs';
import {assertFieldScope as assertBankScope} from './field-scope.mjs';
import {requireFieldRouteStore} from './device-context-bank.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const flags=()=>({deviceBankOnly:true,activationAuthorized:false,navigationAuthorized:false,cadenceTarget:null});
export function createNativeRecorderDeviceBank({explicit=false,store,source,clock=createClock(),observation=null,visible=()=>!globalThis.document?.hidden}={}){
 assertBankScope();requireFieldRouteStore(store);ck(explicit===true&&source,'BANC-LOCAL-UNIQUEMENT');
 let state='IDLE',header=null,anchor=null,inFlight=null,hiddenWork=null,hiddenLatch=false,analysis=null,analysisPending=false,unclosed=[],reason=null;
 const stopped=()=>['SAVED','SAVED-ANALYSIS-PENDING'].includes(state);
 function status(){return {state,activityId:header?.id??null,durableStatus:header?.status??null,durableEvents:header?.count??0,analysisPending,analysis:analysis?structuredClone(analysis):null,unclosed:unclosed.map(h=>({id:h.id,status:h.status})),reason,source:source.status(),...flags()}}
 function user(o){ck(o?.explicit===true&&o?.atRest===true&&visible()&&!hiddenLatch,'ACTION-A-L-ARRET')}
 function now(){return clock.check(anchor).instantMs}
 function fail(code){observe('stopView',header?.lastAt??0,'OBSERVATION-INTERROMPUE');reason=code;state='REVIEW';void source.stop()}
 function observe(method,...args){try{observation?.[method]?.(...args)}catch{try{observation?.stopView?.(header?.lastAt??0,'OBSERVATION-INTERROMPUE')}catch{}}}
 function accept(h){validateHeader(h);ck(h.provenance==='DEVICE'&&(!header||h.id===header.id),'ACTIVITY-IDENTITY');header=h}
 function exclusive(fn){
  ck(!inFlight,'OPERATION-EN-COURS');const p=Promise.resolve().then(fn);inFlight=p;
  return p.finally(()=>{if(inFlight===p)inFlight=null})
 }
 async function list(){try{return await store.list()}catch(e){if(e.message==='DATABASE-ABSENT')return [];throw e}}
 function readSource(){now();const sample=source.read();ck(sample?.kind==='SAMPLE'&&Number.isSafeInteger(sample.at),'SOURCE-SAMPLE');return sample}
 function readSourceWithHeading(){
  now();const packet=typeof source.readWithHeading==='function'?source.readWithHeading():{event:source.read(),course:null};ck(packet?.event?.kind==='SAMPLE'&&Number.isSafeInteger(packet.event.at),'SOURCE-SAMPLE');return packet
 }
 function readyFix(){const sample=readSource();ck(sample.gps?.status==='OBSERVED','GPS-NON-PRET');return sample.at}
 async function append(events,course=null){
  const v=await store.append(header.id,{expectedHead:header.head,events});ck(v.verifiedWrite===true,'ECRITURE-NON-RELUE');accept(v.header);for(const event of events)observe('accept',event,v.header,event.kind==='SAMPLE'?course:null);return v
 }
 async function storeResult(saved){
  ck(saved?.verified===true&&saved.header?.status==='STOPPED','STOP-NON-VERIFIE');accept(saved.header);observe('accept',{kind:'STOP',at:saved.header.lastAt},saved.header);observe('stopView',saved.header.lastAt,'STOP');analysis=saved.analysis??null;analysisPending=saved.analysisPending===true;ck(analysisPending===(analysis===null),'ANALYSIS-STATE');state=analysisPending?'SAVED-ANALYSIS-PENDING':'SAVED';void source.stop();return status()
 }
 async function interruptAt(at,why,{stopSource=false}={}){
  if(header?.status!=='RECORDING')return status();
  ck(at>header.lastAt,'HORLOGE-NON-CROISSANTE');
  const v=await store.recover(header.id,{at,expectedHead:header.head});ck(v.verifiedWrite===true,'ECRITURE-NON-RELUE');accept(v.header);observe('accept',{kind:'INTERRUPT',at},v.header);state='INTERRUPTED';reason=why;if(stopSource)void source.stop();return status()
 }
 async function prepare(o){user(o);return exclusive(async()=>{
  ck(state==='IDLE','PREPARATION-ETAT');state='PREPARING';anchor=clock.capture();
  try{await source.start(o);ck(visible()&&!hiddenLatch,'ECRAN-MASQUE');unclosed=(await list()).filter(h=>h.status!=='STOPPED');ck(!hiddenLatch&&visible(),'ECRAN-MASQUE');state=unclosed.length?'RECOVERY-REQUIRED':'READY';return status()}
  catch(e){fail('PREPARATION-A-REVOIR');throw e}
 })}
 async function start(o){user(o);return exclusive(async()=>{
  ck(state==='READY'&&header===null,'START-STATE');const at=readyFix();ck(visible()&&!hiddenLatch,'ECRAN-MASQUE');
  try{const v=await store.start({at});ck(v.verified===true&&v.header?.status==='RECORDING','START-NON-VERIFIE');accept(v.header);observe('start',v.header,v.observationBinding);state='RECORDING';reason=null;return status()}catch(e){fail('START-A-RELIRE');throw e}
 })}
 async function recover(o){user(o);return exclusive(async()=>{
  ck(state==='RECOVERY-REQUIRED'&&validId(o.id)&&unclosed.some(h=>h.id===o.id),'RECOVERY-STATE');
  try{const saved=await store.read(o.id);ck(saved.verified===true,'RECOVERY-NON-VERIFIE');accept(saved.header);observe('recover',header);
   if(header.status==='STOPPED')return await storeResult(saved);
   if(header.status==='RECORDING')return await interruptAt(now(),'REPRISE-APRES-INTERRUPTION');
   state=header.status==='PAUSED'?'PAUSED':'INTERRUPTED';reason='ACTIVITE-RELUE';return status()
  }catch(e){fail('RECUPERATION-A-REVOIR');throw e}
 })}
 async function tick(){
  if(inFlight||state!=='RECORDING'||hiddenLatch)return status();
  return exclusive(async()=>{
   try{const {event,course}=readSourceWithHeading();
    if(hiddenLatch||!visible())return status();
    if(event.at<=header.lastAt)return status();
    if(event.at-header.lastAt>limits.maxSampleGapMs)return await interruptAt(event.at,'INTERVALLE-NON-OBSERVE');
    await append([event],course);return status()
   }catch(e){fail('ENREGISTREMENT-A-RELIRE');throw e}
  })
 }
 async function pause(o){user(o);return exclusive(async()=>{
  ck(state==='RECORDING','PAUSE-STATE');try{const at=now();if(at-header.lastAt>limits.maxSampleGapMs)return await interruptAt(at,'INTERVALLE-NON-OBSERVE');
   await append([{kind:'PAUSE',at}]);state='PAUSED';reason=null;return status()
  }catch(e){fail('PAUSE-A-RELIRE');throw e}
 })}
 async function reconnect(o){
  ck(o?.explicit===true&&o?.atRest===true&&visible(),'ACTION-A-L-ARRET');
  return exclusive(async()=>{
   ck(['PAUSED','INTERRUPTED'].includes(state)&&source.status().state==='IDLE','RECONNEXION-STATE');
   anchor=clock.capture();hiddenLatch=false;
   try{await source.start(o);ck(visible()&&!hiddenLatch,'ECRAN-MASQUE');const v=await store.read(header.id);ck(v.verified===true&&v.header.head===header.head,'HEAD-CONFLICT');return status()}
   catch(e){fail('RECONNEXION-A-RELIRE');throw e}
  })
 }
 async function resume(o){user(o);return exclusive(async()=>{
  ck(['PAUSED','INTERRUPTED'].includes(state)&&source.status().state==='READY','RESUME-STATE');const at=readyFix();
  try{await append([{kind:'RESUME',at}]);state='RECORDING';reason=null;return status()}catch(e){fail('REPRISE-A-RELIRE');throw e}
 })}
 async function finish(o){user(o);return exclusive(async()=>{
  ck(['RECORDING','PAUSED','INTERRUPTED'].includes(state),'STOP-STATE');
  try{
   const at=now();if(header.status==='RECORDING'&&at-header.lastAt>limits.maxSampleGapMs)return await interruptAt(at,'INTERVALLE-NON-OBSERVE');
   try{return await storeResult(await store.finish(header.id,{expectedHead:header.head,at}))}
   catch(e){const saved=await store.read(header.id);if(saved.header.status==='STOPPED')return await storeResult(saved);throw e}
  }catch(e){fail('STOP-A-RELIRE');throw e}
 })}
 async function retryAnalysis(o){ck(o?.explicit===true&&o?.atRest===true&&visible(),'ACTION-A-L-ARRET');return exclusive(async()=>{ck(state==='SAVED-ANALYSIS-PENDING','ANALYSE-STATE');return storeResult(await store.analyzeSaved(header.id))})}
 async function cancel(o){user(o);return exclusive(async()=>{
  ck(['READY','RECOVERY-REQUIRED'].includes(state),'CANCEL-STATE');state='CLOSED';reason='PREPARATION-ANNULEE';void source.stop();return status()
 })}
 // Called for visibility loss or pagehide; best effort, no promise of completion
 // when the user agent freezes or kills the process. The previous durable event
 // remains the recovery anchor. No automatic resume when the page is visible.
 function hidden(){
  hiddenLatch=true;observe('stopView',header?.lastAt??0,'ECRAN-MASQUE');if(hiddenWork)return hiddenWork;
  const running=inFlight;
  const work=(async()=>{
   try{await running}catch{}
   if(state==='RECORDING'){try{await exclusive(()=>interruptAt(now(),'ECRAN-MASQUE',{stopSource:true}))}catch{fail('INTERRUPTION-A-RELIRE')}}
   else if(['PREPARING','READY','RECOVERY-REQUIRED'].includes(state)){state='REVIEW';reason='ECRAN-MASQUE';void source.stop()}
   else if(!stopped())void source.stop();
   return status()
  })();
  hiddenWork=work;return work.finally(()=>{if(hiddenWork===work)hiddenWork=null})
 }
 return Object.freeze({prepare,start,recover,tick,pause,resume,reconnect,finish,retryAnalysis,cancel,hidden,status,...flags()})
}
export function attachRecorderLifecycle(recorder,{doc=globalThis.document,win=globalThis.window,interval=globalThis.setInterval,clear=globalThis.clearInterval,onError=()=>{}}={}){
 const safe=p=>Promise.resolve(p).catch(onError);
 const hide=()=>{if(doc.hidden)void safe(recorder.hidden())},pagehide=()=>{void safe(recorder.hidden())};
 doc.addEventListener('visibilitychange',hide);win.addEventListener('pagehide',pagehide);
 const timer=interval(()=>{if(!doc.hidden)void safe(recorder.tick())},1000);
 return ()=>{clear(timer);doc.removeEventListener('visibilitychange',hide);win.removeEventListener('pagehide',pagehide)}
}

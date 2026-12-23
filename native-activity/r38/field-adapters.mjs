// R38J — connect the R38E view to the existing one-source recorder and R34P
// diagnostic. No production authorization, no direct Dura sports data.
import {listenDuraPassively} from './dura-settled-listener.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const NONE=Object.freeze({heart:'UNAVAILABLE',cadence:'UNAVAILABLE'});
const flags=Object.freeze({navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const ck=(b,m)=>{if(!b)throw Error(m)};
export function createFieldAdapters({source,recorder,acquireDiagnosticLease,bluetooth=globalThis.navigator?.bluetooth,
 secure=()=>globalThis.isSecureContext===true,visible=()=>!globalThis.document?.hidden,
 listen=listenDuraPassively,sleep=wait,now=()=>performance.now(),sampleWaitMs=12000}={}){
 ck(source&&recorder&&typeof acquireDiagnosticLease==='function','ADAPTATEURS-REQUIS');
 let phase='IDLE',controller=null,duraAttempt=false,directAttempt=false,diagnosticRelease=null,pendingOperation=null;
 const idle=()=>source.status().state==='IDLE'&&recorder.status().state==='IDLE';
 function readLive(){if(!visible()||source.status().state!=='READY')return null;try{return source.read()}catch{return null}}
 async function doListenDura(token){
  ck(phase==='IDLE'&&!duraAttempt&&idle()&&visible()&&secure()&&token?.passiveMetadataOnly===true&&token?.businessWriteAllowed===false&&token?.listenMs===45000,'DURA-PREFLIGHT');
  duraAttempt=true;phase='DURA';const local=controller=new AbortController();
  try{
   diagnosticRelease=await acquireDiagnosticLease();
   if(local.signal.aborted||!visible())return {settled:true,result:{status:'USER-STOP'}};
   const result=await listen({bluetooth,explicit:true,atRest:true,isolatedTest:true,secureContext:secure(),signal:local.signal,listenMs:45000});
   if(result?.cleanupConfirmed!==true){phase='BLOCKED';return {settled:false}}
   return {settled:true,result:{status:result.status,observedNotificationCount:result.observedNotificationCount}};
  }catch{if(diagnosticRelease){phase='BLOCKED';return {settled:false}}return {settled:true,result:{status:'LEASE-UNAVAILABLE'}}}
  finally{if(phase!=='BLOCKED'){diagnosticRelease?.();diagnosticRelease=null;phase='IDLE'}controller=null;}
 }
 async function doConnectDirect(token){
  ck(phase==='IDLE'&&!directAttempt&&idle()&&visible()&&token?.knownSensorsOnly===true,'DIRECT-PREFLIGHT');
  directAttempt=true;phase='DIRECT';const local=controller=new AbortController();
  try{
   // prepare owns the existing source and recorder lease, not a second watch.
   await recorder.prepare({atRest:true,explicit:true});
   const end=now()+sampleWaitMs;
   let result=NONE;
   while(!local.signal.aborted&&visible()&&source.status().state==='READY'){
    const s=readLive();result={heart:s?.heart?.status==='OBSERVED'?'OBSERVED':'UNAVAILABLE',cadence:s?.cadence?.status==='OBSERVED'?'OBSERVED':'UNAVAILABLE'};
    if(result.heart==='OBSERVED'&&result.cadence==='OBSERVED'||now()>=end)break;
    await sleep(Math.min(250,Math.max(0,end-now())));
   }
   if(local.signal.aborted||!visible()||source.status().state!=='READY'){
    await source.stop();phase='BLOCKED';return {settled:local.signal.aborted&&visible()&&source.status().state==='IDLE',result:NONE}
   }
   // Recorder stays prepared, live values are obtained from the same source.
   phase='DIRECT-READY';return {settled:true,result};
  }catch{
   try{await source.stop()}catch{}
   phase='BLOCKED';return {settled:false};
  }finally{controller=null;}
 }
 function interruptAcquisition(){
  controller?.abort();
  if(phase==='DIRECT')return source.stop();
 }
 function visibilityLost(){if(phase==='DURA'||phase==='DIRECT')return interruptAcquisition();if(phase==='DIRECT-READY'){phase='BLOCKED';return source.stop()}}
 function track(fn,token){const p=fn(token);if(!pendingOperation){pendingOperation=p;p.then(()=>{if(pendingOperation===p)pendingOperation=null},()=>{if(pendingOperation===p)pendingOperation=null})}return p}
 const listenDura=token=>track(doListenDura,token),connectDirect=token=>track(doConnectDirect,token);
 async function close(){
  try{await interruptAcquisition()}catch{}
  try{await pendingOperation}catch{}
  try{await source.stop()}catch{}
  const settled=diagnosticRelease===null&&source.status().state==='IDLE'&&phase!=='DURA'&&phase!=='DIRECT';
  phase='BLOCKED';return {settled};
 }
 const status=()=>({phase,preflightSourcesReady:phase==='DIRECT-READY'&&visible()&&source.status().state==='READY',recorderState:recorder.status().state,...flags});
 return Object.freeze({listenDura,connectDirect,interruptAcquisition,visibilityLost,readLive,status,close});
}

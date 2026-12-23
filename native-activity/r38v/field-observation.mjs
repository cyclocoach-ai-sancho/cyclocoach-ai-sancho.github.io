// R38V: extra display from the SAME normalized GPS sample; optional,
// non-prescriptive motion sidecar, no radio, GPS acquisition, storage or upload.
import {createRideMotionObservation} from '../../coach-altitude-evidence/r38/ride-motion-observation.mjs';
export const SPEED_MAX_AGE_MS=2000;
export function speedDisplay(sample){
 const g=sample?.gps;
 if(g?.status!=='OBSERVED'||!Number.isSafeInteger(g.timestamp)||!Number.isSafeInteger(sample.at)||g.timestamp<0||sample.at<g.timestamp||sample.at-g.timestamp>SPEED_MAX_AGE_MS||!Number.isFinite(g.speedMps)||g.speedMps<0||g.speedMps>25||!Number.isFinite(g.accuracyM)||g.accuracyM<=0||g.accuracyM>25)return {text:'Vitesse GPS : —',available:false};
 return {text:'Vitesse GPS : '+(g.speedMps*3.6).toFixed(1).replace('.',',')+' km/h',available:true,ageMs:sample.at-g.timestamp,source:'PHONE-GPS'};
}
// One source only; reject browsers requiring a different permission workflow.
// No synthetic data if API exists but no event is delivered.
export function motionAdapter(win=globalThis.window){
 if(typeof win?.DeviceMotionEvent!=='function'||typeof win.DeviceMotionEvent.requestPermission==='function'||typeof win.addEventListener!=='function'||typeof win.removeEventListener!=='function')return null;
 let listener=null;
 return {start({reading,error}){
  if(listener)throw Error('MOTION-ALREADY-STARTED');
  listener=e=>{const a=e.accelerationIncludingGravity;
   try{reading({t:e.timeStamp,raw:[a?.x,a?.y,a?.z]})}catch{error()}};
  win.addEventListener('devicemotion',listener,{passive:true});
 },stop(){if(listener)win.removeEventListener('devicemotion',listener);listener=null}};
}
const recording=s=>s?.state==='RECORDING'&&typeof s.activityId==='string'&&s.activityId.length>0&&s.durableStatus==='RECORDING';
const saved=s=>['SAVED','SAVED-ANALYSIS-PENDING'].includes(s?.state)&&s.durableStatus==='STOPPED';
export function createFieldMotionSidecar({clock=()=>performance.now(),wallClock=()=>Date.now(),visible=()=>!document.hidden,secure=()=>globalThis.isSecureContext===true,subscribeVisibility=f=>{document.addEventListener('visibilitychange',f);return ()=>document.removeEventListener('visibilitychange',f)},adapterFactory=async()=>motionAdapter()}={}){
 let instance=null,activityId=null,armed=false,eligible=true,ownerRecording=false,ownerEnd=null,notifyOwner=null,stored=null,exported=false;
 const status=()=>({enabled:armed,activityId,ownerEnd,observation:instance?.status()??null,availableForExport:!!stored&&!exported,completedWindows:stored?.report.windows.length??instance?.status().completeWindows??0,validWindows:stored?.report.windows.filter(w=>w.valid).length??null,gradeQualified:false,navigationAuthorized:false});
 function arm({explicitConsent=false,fixedMountDeclared=false,atRest=false}={}){
  if(instance||!eligible||!visible()||!secure()||!atRest||!explicitConsent||!fixedMountDeclared)return false;armed=true;return true;
 }
 // Only after verified START, never on a recovery, resume, tick or page reload.
 async function start(owner,{atRest=false}={}){
  if(!eligible||!armed||instance||!recording(owner)||!atRest||!visible()||!secure())return status();
  eligible=false;activityId=owner.activityId;ownerRecording=true;
  try{
   instance=createRideMotionObservation({clock,wallClock,visible:()=>visible()&&ownerRecording,subscribeVisibility:f=>{notifyOwner=f;const unsub=subscribeVisibility(f);return ()=>{notifyOwner=null;unsub?.()}},adapterFactory});
   await instance.start({explicitConsent:true,fixedMountDeclared:true,stationaryStart:true,secureContext:true,source:'accelerationIncludingGravity'});
  }catch{ownerRecording=false;ownerEnd='sidecar-error';instance?.discard()}
  return status()
 }
 // The collector's own visibility gate ends it without asserting immobility.
 // Track owner reason separately, including automatic interruption and pause.
 function observeOwner(owner){
  if(!instance||!ownerRecording)return status();
  if(!recording(owner)||owner.activityId!==activityId){ownerEnd=owner?.state??'owner-unavailable';ownerRecording=false;notifyOwner?.()}
  return status()
 }
 function endAtRest(owner,{atRest=false}={}){
  if(!instance||!atRest||!visible()||owner?.activityId!==activityId)return status();
  ownerEnd=ownerEnd??owner.state;ownerRecording=false;instance.stop({stationaryStop:true});return status()
 }
 // Seal in memory only after STOP verified, no export simply because recording ended.
 function seal(owner,{atRest=false}={}){
  if(!instance||stored||!atRest||!visible()||!saved(owner)||owner.activityId!==activityId)return false;
  endAtRest(owner,{atRest:true});
  const report=instance.takeReport({stationaryStop:true,explicitExport:true});if(!report)return false;
  stored={schema:'CCAI-R38V-motion-study-v1',activityId,ownerEnd,report};
  return true
 }
 function exportReport({atRest=false,explicit=false,id}={}){
  if(!stored||exported||!atRest||!explicit||!visible()||id!==activityId)return null;
  // Do not mark as exported until the caller has actually offered the local file.
  return stored;
 }
 function acknowledgeExport(id){if(id===activityId&&stored){exported=true;return true}return false}
 function discard(){eligible=false;ownerRecording=false;ownerEnd='discard';instance?.discard();stored=null;exported=true;return status()}
 return Object.freeze({arm,start,observeOwner,endAtRest,seal,exportReport,acknowledgeExport,discard,status});
}

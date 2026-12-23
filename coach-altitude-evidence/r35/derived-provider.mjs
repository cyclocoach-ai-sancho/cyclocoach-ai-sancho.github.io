// R35E: isolated partial live counters, using R32V's existing acceptance rule.
// No complete distance or Dura equivalence is inferred from incomplete GPS.
import {nativeRollingStep} from '../../native-activity/r32v/altitude-native.mjs';
import {createDirectProviderFixture} from './direct-provider.mjs';
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const ck=(b,m)=>{if(!b)throw Error(m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function createDerivedProviderFixture(options={}){
 const direct=createDirectProviderFixture(options);
 const {wallOrigin,monoOrigin,clockUncertaintyMs}=options;
 let state='IDLE',last=null,startAt=null,receipt=monoOrigin,previous=null,recording=0,paused=0,interrupted=0,moving=0,distance=0,maximum=null,rollingPairs=0;
 const flags={fixtureOnly:true,physicalQualified:false,gradeQualified:false,coachPrescriptionActive:false,activationAuthorized:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false};
 const allowed={IDLE:['START'],RECORDING:['SAMPLE','PAUSE','INTERRUPT','STOP'],PAUSED:['RESUME','STOP'],INTERRUPTED:['RESUME','STOP'],STOPPED:[]};
 function accept(e,at){
  ck(ms(at)&&at>=receipt&&ms(e?.at)&&e.at>=wallOrigin&&monoOrigin+e.at-wallOrigin<=at&&(!last||e.at>last.at),'EVENT-CLOCK');
  ck(allowed[state].includes(e.kind),'EVENT-STATE');
  if(e.kind==='START')ck(exact(e,['kind','at','provenance'])&&e.provenance==='FIXTURE','FIXTURE-START');
  else if(e.kind==='SAMPLE')ck(exact(e,['kind','at','gps','heart','cadence']),'SAMPLE-SCHEMA');
  else ck(exact(e,['kind','at']),'CONTROL-SCHEMA');
  receipt=at;
  if(last){
   const dt=e.at-last.at;
   if(state==='RECORDING'&&e.kind==='INTERRUPT'||state==='INTERRUPTED')interrupted+=dt;
   else if(state==='RECORDING')recording+=dt;else if(state==='PAUSED')paused+=dt;
  }
  if(e.kind==='SAMPLE'){
   direct.accept(e,at);const v=direct.snapshot(at).observations.speed;
   // Direct provider checks validity and actual original timestamp.
   const projected=monoOrigin+e.gps?.timestamp-wallOrigin;
   const good=v.value!==null&&v.measurementAt===projected&&v.value===e.gps.speedMps&&at-v.measurementAt+clockUncertaintyMs<2000;
   if(good){
    if(!previous||e.gps.timestamp>previous.gps.timestamp){
     if(previous){
      const step=nativeRollingStep(previous,e);
      if(step){moving+=step.dt;distance+=step.dx;rollingPairs++}
     }
     maximum=Math.max(maximum??0,v.value);
     previous=structuredClone(e);
    }
   }else previous=null;
  }else{
   direct.invalidate(at);previous=null;
   if(e.kind==='START'){state='RECORDING';startAt=e.at}
   else if(e.kind==='RESUME')state='RECORDING';
   else state={PAUSE:'PAUSED',INTERRUPT:'INTERRUPTED',STOP:'STOPPED'}[e.kind];
  }
  // Store no coordinates in the last event metadata.
  last={kind:e.kind,at:e.at};
 }
 function snapshot(at){
  ck(ms(at)&&at>=receipt,'MONOTONIC-CLOCK');receipt=at;
  const elapsed=startAt===null?null:last.at-startAt;
  const ageMs=last===null?null:at-(monoOrigin+last.at-wallOrigin)+clockUncertaintyMs;
  const current=state!=='IDLE'&&state!=='STOPPED'&&ageMs<2000;
  const numbers=elapsed===null?null:{elapsedMs:elapsed,recordingMs:recording,pausedMs:paused,interruptedMs:interrupted,observedRollingMs:moving,unclassifiedRecordingMs:recording-moving,observedDistanceM:rollingPairs?distance:null,observedRollingMeanMps:moving?distance/(moving/1000):null,observedMaxGpsSpeedMps:maximum,rollingPairs};
  return {state,ageMs,status:state==='STOPPED'?'FIXTURE-FINAL-PARTIAL':current?'FIXTURE-CURRENT-PARTIAL':'UNAVAILABLE',counters:current||state==='STOPPED'?numbers:null,
   // Deliberately null: observed statistics must not masquerade as ride totals.
   distanceM:null,movingTimeMs:null,meanSpeedMps:null,maxSpeedMps:null,elevationGainM:null,elevationLossM:null,...flags};
 }
 return Object.freeze({accept,snapshot,...flags});
}

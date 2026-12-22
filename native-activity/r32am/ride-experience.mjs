// Same durable event sink, never a second GPS/watch/BLE or activity writer.
// R32M hydration: distinct recent GPS fixes, existing rolling thresholds and
// exact approved audio only, no catch-up on interruption.
import {createHydration} from '../../coach-route-forecast/session/r32m/hydration.mjs';
import {timeMarkers,durations} from '../../coach-route-forecast/session/r32m/protocol.mjs';
import {createGuide} from './audio-guide.mjs';
import {createWakeControl} from './wake-control.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
export function createRideExperience({guide=createGuide(),wakeFactory=createWakeControl,nav=globalThis.navigator,visible=()=>!globalThis.document?.hidden,now=()=>Date.now(),onChange=()=>{}}={}){
 let active=false,started=false,finished=false,recovered=false,activityId=null,lastSeq=null,lastAt=null,lastFix=null,stage=0,observedMs=0,markers=[],plannedMinutes=null;
 let voiceStatus='NOT-CHECKED',voiceSource=null,bipTested=false,bipConfirmed=false,voiceTestCompleted=false,voiceConfirmed=false,bipRequested=0,stageText='Aucune étape chronométrée',clockGaps=0,closed=false;
 const change=()=>{try{onChange()}catch{}};
 const wake=wakeFactory({nav,visible,onChange:change,onLoss:()=>{if(active&&visible()){guide.step('wake-lost-'+wake.summary().losses,'','',{urgent:true,audible:bipConfirmed});change()}}});
 const hydration=createHydration({play:done=>guide.playVoice(done),stop:()=>guide.stopVoice()});
 function configure(minutes){ck(!started&&!closed,'PREPARATION');plannedMinutes=durations.includes(minutes)?minutes:null;markers=plannedMinutes===null?[]:timeMarkers(plannedMinutes);stageText=markers.length?'Étapes prévues : '+plannedMinutes+' min de contrôle, pas une durée sportive':'Aucune étape chronométrée';change()}
 async function testBip(){ck(!started&&!closed&&visible(),'ACTION-A-L-ARRET');bipConfirmed=false;voiceConfirmed=false;bipTested=await guide.test();change();return bipTested}
 function confirmBip(){ck(!started&&!closed&&visible()&&bipTested&&!guide.tonesBusy(),'BIP-A-TERMINER');bipConfirmed=guide.confirm();change();return bipConfirmed}
 async function prepareVoice(result){ck(!started&&!closed&&visible()&&bipConfirmed,'ACTION-A-L-ARRET');voiceTestCompleted=voiceConfirmed=false;guide.clearVoice();voiceStatus=['ABSENT','REVIEW','VERIFIED'].includes(result?.status)?result.status:'REVIEW';voiceSource=null;
  if(voiceStatus==='VERIFIED'){if(await guide.prepareVoice(result.clip)&&visible()&&!closed){voiceSource=result.source;change();return true}voiceStatus='AUDIO-REVIEW'}
  change();return false
 }
 async function previewVoice(){ck(!started&&!closed&&visible()&&voiceStatus==='VERIFIED','VOIX');voiceConfirmed=false;voiceTestCompleted=await guide.preview();if(!visible()||closed)voiceTestCompleted=false;change();return voiceTestCompleted}
 function confirmVoice(){ck(!started&&!closed&&visible()&&voiceStatus==='VERIFIED'&&voiceTestCompleted&&guide.voiceUsable(),'VOIX');voiceConfirmed=true;change()}
 function ready(){guide.silence()}
 function start(header){if(closed)return;ck(!started&&header.status==='RECORDING','START');started=active=true;activityId=header.id;lastSeq=header.count;lastAt=header.lastAt;wake.riding(true);change()}
 function recover(header){if(closed)return;started=recovered=true;active=false;activityId=header.id;lastSeq=header.count;lastAt=null;stageText='Reprise : étapes/voix non relancées';hydration.end();wake.riding(false);change()}
 function gap(){lastAt=null;lastFix=null;hydration.gap();guide.silence()}
 function accept(event,header){
  if(closed||finished||!started||header.id!==activityId)return;
  if(header.count!==lastSeq+1){lastSeq=header.count;clockGaps++;gap();return}
  lastSeq=header.count;
  if(event.kind!=='SAMPLE'){
   gap();active=event.kind==='RESUME';wake.riding(active);
   if(active)lastAt=event.at;
   if(event.kind==='STOP'){finished=true;hydration.end();wake.close();guide.silence()}
   change();return
  }
  if(!active||!visible()) {gap();return}
  const t=now();
  // Clock anchored by recorder; also refuse delayed post-commit playback.
  if(!Number.isSafeInteger(t)||t<event.at||t-event.at>=4000){clockGaps++;gap();return}
  if(lastAt!==null&&event.at>lastAt&&event.at-lastAt<=3000)observedMs+=event.at-lastAt;
  else if(lastAt!==null){clockGaps++;gap()}
  lastAt=event.at;
  if(recovered)return;
  const previous=stage;while(stage<markers.length&&observedMs>=markers[stage])stage++;
  if(stage>previous){stageText=stage===markers.length?'Durée d’observation prévue atteinte : poursuis ou arrête-toi quand tu le peux en sécurité.':'Étape '+stage+'/'+markers.length+' · aucun geste demandé';if(guide.step('stage-'+stage,'','',{urgent:stage===markers.length,audible:bipConfirmed}))bipRequested++}
  const g=event.gps;
  if(g?.status!=='OBSERVED'||g.accuracyM>15||t-g.timestamp>=4000||g.timestamp>event.at){hydration.gap();lastFix=null;change();return}
  if(lastFix===null||g.timestamp>lastFix){
   lastFix=g.timestamp;hydration.observe({t:g.timestamp,lat:g.lat,lon:g.lon,accuracy:g.accuracyM,speed:g.speedMps},event.at);
   hydration.pump(t,{voiceReady:nav?.onLine===false&&voiceConfirmed&&guide.voiceUsable(),priorityBusy:guide.tonesBusy(),visible:visible()});
  }else if(g.timestamp<lastFix){hydration.gap();lastFix=null}
  change()
 }
 function networkChanged(){hydration.gap();lastFix=null;change()}
 function suspend(){active=false;gap();wake.close();change()}
 function close(){if(closed)return;closed=true;active=false;hydration.end();wake.close();guide.dispose();change()}
 function summary(){return {activityId,recovered,finished,plannedMinutes,observedMs,stage,stageText,clockGaps,bipTested,bipConfirmed,bipRequested,guide:guide.summary(),voiceStatus,voiceSource,voiceTestCompleted,voiceConfirmed,hydration:hydration.summary(),wake:wake.summary(),physicalScreenObserved:false,physicalAudibilityProven:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null}}
 return {configure,ready,testBip,confirmBip,prepareVoice,previewVoice,confirmVoice,armWake:()=>wake.arm(),start,recover,accept,networkChanged,suspend,close,summary,tonesBusy:()=>guide.tonesBusy()}
}

// Initial post-save native activity analysis. Never infer a planned objective,
// complete distance, physiological fitness, road grade or FIT provenance.
import {verifyJournal,limits} from './journal.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const metric=()=>({ms:0,sum:0,max:null});
function put(x,a,b,dt){x.ms+=dt;x.sum+=(a+b)*dt/2;x.max=Math.max(x.max??0,a,b)}
const finish=x=>({observedMs:x.ms,mean:x.ms?x.sum/x.ms:null,max:x.max});
export async function analyzeNativeActivity(header,rows){
 const v=await verifyJournal(header,rows),h=v.header;ck(h.status==='STOPPED','ACTIVITY-NOT-SAVED');
 let recordingMs=0,pausedMs=0,interruptedMs=0,observedMs=0,observedGpsMs=0,rollingMs=0,stationaryMs=0,observedDistanceM=0,altitudePoints=0,observedPositionPoints=0,invalidSteps=0;
 let last=null,state=null;
 const heart=metric(),cadence=metric(),positiveCadence=metric(),gpsSpeed=metric();
 for(const {event:e} of v.rows){
  if(e.kind==='SAMPLE'){if(e.gps.status==='OBSERVED'){observedPositionPoints++;if(e.gps.altitudeM!==null)altitudePoints++}}
  if(last){
   const dt=e.at-last.at;
   if(state==='RECORDING'&&e.kind==='INTERRUPT')interruptedMs+=dt;else if(state==='RECORDING')recordingMs+=dt;else if(state==='PAUSED')pausedMs+=dt;else if(state==='INTERRUPTED')interruptedMs+=dt;
   // An interrupted process or time gap is never filled with copied samples.
   if(state==='RECORDING'&&last.kind==='SAMPLE'&&e.kind==='SAMPLE'&&dt<=limits.maxSampleGapMs){
    observedMs+=dt;
    for(const [name,x] of [['heart',heart],['cadence',cadence]]){
     const a=last[name],b=e[name];if(a.status==='OBSERVED'&&b.status==='OBSERVED'&&b.timestamp>a.timestamp){put(x,a.value,b.value,dt);if(name==='cadence'&&a.value>0&&b.value>0)put(positiveCadence,a.value,b.value,dt)}
    }
    const a=last.gps,b=e.gps,fixDt=b.timestamp-a.timestamp;
    if(a.status==='OBSERVED'&&b.status==='OBSERVED'&&fixDt>0&&fixDt<=limits.maxSampleGapMs&&Math.abs(fixDt-dt)<=1000){
     const dx=metres(a,b),speed=dx/(fixDt/1000);
     if(Number.isFinite(dx)&&speed<=limits.maxStepSpeedMps){
      observedGpsMs+=dt;
      if(a.speedMps!==null&&b.speedMps!==null){
       put(gpsSpeed,a.speedMps,b.speedMps,dt);
       const predicted=(a.speedMps+b.speedMps)/2*fixDt/1000;
       const consistent=Math.abs(dx-predicted)<=Math.max(3,a.accuracyM+b.accuracyM);
       if(consistent&&a.speedMps>=1&&b.speedMps>=1&&dx>=.5){rollingMs+=dt;observedDistanceM+=dx}
       else if(a.speedMps<=.3&&b.speedMps<=.3&&dx<=Math.max(3,a.accuracyM+b.accuracyM))stationaryMs+=dt
      }
     }else invalidSteps++;
    }else if(a.status==='OBSERVED'&&b.status==='OBSERVED')invalidSteps++
   }
  }
  if(e.kind==='START'||e.kind==='RESUME')state='RECORDING';
  else if(e.kind==='PAUSE')state='PAUSED';
  else if(e.kind==='INTERRUPT')state='INTERRUPTED';
  else if(e.kind==='STOP')state='STOPPED';
  last=e
 }
 const elapsedMs=h.lastAt-h.startAt;
 ck(recordingMs+pausedMs+interruptedMs===elapsedMs&&rollingMs+stationaryMs<=observedGpsMs&&observedGpsMs<=observedMs&&observedMs<=recordingMs,'DURATION');
 return {schema:'CCAI-native-activity-analysis-v1',id:h.id,sourceHead:h.head,provenance:h.provenance,mode:'FREE-GPS',savedActivity:true,elapsedMs,recordingMs,pausedMs,interruptedMs,observedMs,unobservedRecordingMs:recordingMs-observedMs,observedGpsMs,rollingMs,stationaryMs,unknownMotionMs:recordingMs-rollingMs-stationaryMs,observedDistanceM:rollingMs?observedDistanceM:null,distanceM:null,observedPositionPoints,altitudePoints,invalidSteps,heart:finish(heart),cadence:finish(cadence),positiveCadence:finish(positiveCadence),gpsSpeedMps:finish(gpsSpeed),ascentM:null,descentM:null,gradeQualified:false,slopes:null,vam:null,fitImported:false,fitDeduplicated:false,analysisComplete:false,trainingAssessment:'NOT-APPLICABLE',prescriptionScore:null,limitations:['DISTANCE-PARTIELLE','RELIEF-ET-COMPARAISONS-A-INTEGRER','DEDOUBLONNAGE-FIT-A-INTEGRER'],navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null}
}

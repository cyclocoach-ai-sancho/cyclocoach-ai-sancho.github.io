// R35D: synthetic, read-only projection of R32 SAMPLE observations.
// No device access, source pairing, route control, persistence or prescription.
import {createTelemetryStudy,FIELDS} from './telemetry-contract.mjs';

const owners=Object.freeze({
 speed:'PHONE-GPS-FIXTURE',altitude:'PHONE-GPS-FIXTURE',
 heart:'POLAR-FIXTURE',cadence:'WAHOO-FIXTURE'
});
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const ck=(b,m)=>{if(!b)throw Error(m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const pilot=Object.freeze({horizontalAccuracyM:25,altitudeAccuracyM:20});
export const DIRECT_PILOT_LIMITS=pilot;

// The caller supplies a known clock correspondence. This is not a real
// Android clock calibration. In particular sampledAt is never receipt time.
export function createDirectProviderFixture({mode,fixtureOnly=false,wallOrigin,monoOrigin,clockUncertaintyMs}={}){
 ck(fixtureOnly===true&&ms(wallOrigin)&&ms(monoOrigin)&&ms(clockUncertaintyMs),'FIXTURE-CLOCK');
 const bus=createTelemetryStudy({mode,fixtureOnly:true});
 bus.configure({atRest:true,explicit:true,fieldOwners:owners,at:monoOrigin});
 for(const source of new Set(Object.values(owners)))bus.connect({source,epoch:source,at:monoOrigin,explicit:true,atRest:true});
 let lastAt=monoOrigin,lastSample=null,interruptedAt=null,blocked=new Map(),history=new Map();
 function tick(at){ck(ms(at)&&at>=lastAt,'MONOTONIC-CLOCK');lastAt=at}
 function project(wall){const at=monoOrigin+(wall-wallOrigin);return ms(wall)&&ms(at)?at:null}
 function hide(f,status){blocked.set(f,status)}
 function hideAll(status){for(const f of Object.keys(owners))hide(f,status)}
 function publish(f,value,wall,zeroConfirmed,at){
  const measurementAt=project(wall);
  if(measurementAt===null||measurementAt>at){hide(f,'INVALID-CLOCK');return}
  if(interruptedAt!==null&&measurementAt<=interruptedAt){hide(f,'PRE-INTERRUPTION-MEASUREMENT');return}
  const previous=history.get(f);
  if(previous&&measurementAt<=previous.measurementAt){
   if(measurementAt===previous.measurementAt&&value===previous.value&&zeroConfirmed===previous.zeroConfirmed)return;
   hide(f,'REPEATED-OR-CONFLICTING-MEASUREMENT');return
  }
  const record={schema:'CCAI-TELEMETRY-FIXTURE-v1',source:owners[f],epoch:owners[f],field:f,value,unit:FIELDS[f].unit,measurementAt,receivedAt:at,clockUncertaintyMs,zeroConfirmed,seq:(previous?.seq??0)+1};
  const result=bus.ingest(record,at);
  history.set(f,record);
  if(result.status==='FIXTURE-CANDIDATE')blocked.delete(f);else hide(f,result.status);
 }
 function accept(sample,at){
  tick(at);
  if(!exact(sample,['kind','at','gps','heart','cadence'])||sample.kind!=='SAMPLE'){
   hideAll('INVALID-SAMPLE');return
  }
  const sampledAt=project(sample.at);
  if(sampledAt===null||sampledAt>at||lastSample!==null&&sampledAt<=lastSample){
   hideAll('INVALID-SAMPLE-CLOCK');return
  }
  lastSample=sampledAt;
  const g=sample.gps;
  const gpsOk=exact(g,['status','timestamp','lat','lon','accuracyM','altitudeM','altitudeAccuracyM','speedMps'])&&g.status==='OBSERVED'&&ms(g.timestamp)&&g.timestamp<=sample.at&&range(g.lat,-90,90)&&range(g.lon,-180,180)&&range(g.accuracyM,Number.MIN_VALUE,pilot.horizontalAccuracyM);
  // R32's GPS speed=0 is not a separately confirmed stationary measurement.
  if(gpsOk&&range(g.speedMps,Number.MIN_VALUE,25))publish('speed',g.speedMps,g.timestamp,false,at);
  else hide('speed','GPS-SPEED-UNAVAILABLE');
  if(gpsOk&&range(g.altitudeM,-500,9000)&&range(g.altitudeAccuracyM,Number.MIN_VALUE,pilot.altitudeAccuracyM))publish('altitude',g.altitudeM,g.timestamp,false,at);
  else hide('altitude','GPS-ALTITUDE-UNAVAILABLE');
  for(const [f,min,max] of [['heart',25,250],['cadence',15,220]]){
   const b=sample[f];
   const valid=exact(b,['status','timestamp','value','zeroConfirmed'])&&b.status==='OBSERVED'&&ms(b.timestamp)&&b.timestamp<=sample.at&&
    (range(b.value,min,max)&&b.zeroConfirmed===false||f==='cadence'&&b.value===0&&b.zeroConfirmed===true);
   if(valid)publish(f,b.value,b.timestamp,b.zeroConfirmed,at);else hide(f,'SENSOR-UNAVAILABLE');
  }
 }
 // Pause/interruption/stop explicitly hides all fields; duplicated old
 // notifications cannot make them available again.
 function invalidate(at){tick(at);interruptedAt=at;hideAll('OBSERVATION-INTERRUPTED')}
 function snapshot(at){
  tick(at);const s=bus.snapshot(at);
  for(const [f,status] of blocked){s.observations[f]={field:f,value:null,unit:FIELDS[f].unit,source:owners[f],status,ageMs:null,confidence:'NONE',measurementAt:null,receivedAt:null}}
  if(s.observations.altitude.value!==null)s.observations.altitude={...s.observations.altitude,confidence:'GPS-INDICATIVE-FIXTURE',barometric:false};
  return {...s,clockMapping:'SYNTHETIC-EXPLICIT',gradeQualified:false};
 }
 return Object.freeze({accept,invalidate,snapshot,fixtureOnly:true,activationAuthorized:false});
}

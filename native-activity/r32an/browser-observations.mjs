// Browser GPS and previously paired BLE channels: no data upload, no chooser,
// no forced GATT loss, no instruction or prescription.
import {SerialGate,AutoChannel,readRoles,findKnown} from '../../coach-route-forecast/session/field-legacy/h6g3g6c861-v4f-core.mjs';
import {createClock} from '../../clock/paris-clock-v1.mjs';
import {normalizeSample} from '../r32r/journal.mjs';
const kinds=['heart','cadence'],ck=(b,m)=>{if(!b)throw Error(m)};
const flags=()=>({activationAuthorized:false,navigationAuthorized:false,cadenceTarget:null});
export function acquireRecorderLease(locks=globalThis.navigator?.locks){
 ck(typeof locks?.request==='function','VERROU-INDISPONIBLE');
 return new Promise((ok,no)=>{
  try{Promise.resolve(locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive',ifAvailable:true},lock=>{
   if(!lock){no(Error('AUTRE-SESSION'));return}
   return new Promise(release=>ok(release))
  })).catch(no)}catch(e){no(e)}
 })
}
function copyPosition(p){
 const c=p?.coords,t=p?.timestamp;if(!c||!Number.isFinite(t)||t<0||!Number.isSafeInteger(Math.floor(t)))return null;
 return {timestamp:Math.floor(t),coords:{latitude:c.latitude,longitude:c.longitude,accuracy:c.accuracy,altitude:c.altitude,altitudeAccuracy:c.altitudeAccuracy,speed:c.speed,heading:Number.isFinite(c.heading)&&c.heading>=0&&c.heading<360?c.heading:null}}
}
export function createBrowserObservations({nav=globalThis.navigator,storage=globalThis.localStorage,visible=()=>!globalThis.document?.hidden,
 monotonic=()=>globalThis.performance.now(),clock=createClock({monotonic}),lease=()=>acquireRecorderLease(nav?.locks),
 makeChannel=(kind,options)=>new AutoChannel(kind,options)}={}){
 let state='IDLE',anchor=null,lastPosition=null,lastFixTime=null,watch=null,abort=null,release=null,channels={},tasks=[],bleStatus='NOT-STARTED',gpsStatus='NOT-STARTED',generation=0,settling=null;
 const current=g=>generation===g&&['STARTING','READY'].includes(state);
 function measuredAt(kind,channel){
  const value=kind==='heart'?channel.reader?.at:channel.reader?.eventAt;
  // Project the ORIGINAL notification/event monotonic timestamp onto the
  // session epoch once. Never stamp cached observations with the sampling tick.
  if(!Number.isFinite(value)||value<anchor.monotonicMs||value>monotonic())return null;
  const stamp=anchor.instantMs+Math.floor(value-anchor.monotonicMs);return Number.isSafeInteger(stamp)?stamp:null
 }
 async function start({explicit=false,atRest=false}={}){
  ck(explicit===true&&atRest===true&&visible()&&state==='IDLE','CONDITIONS-SOURCE');ck(typeof nav?.geolocation?.watchPosition==='function'&&typeof nav.geolocation.clearWatch==='function','GPS-INDISPONIBLE');
  state='STARTING';const g=++generation;anchor=clock.capture();lastPosition=null;lastFixTime=null;gpsStatus='WAITING';bleStatus='WAITING';tasks=[];channels={};abort=new AbortController();
  try{
   const acquired=await lease();if(!current(g)){acquired();throw Error('SOURCE-INTERROMPUE')}release=acquired;
   ck(visible(),'ECRAN-MASQUE');
   watch=nav.geolocation.watchPosition(p=>{
    if(!current(g))return;
    const pos=copyPosition(p);if(!pos){lastPosition=null;gpsStatus='INVALID';return}
    if(lastFixTime!==null&&pos.timestamp<=lastFixTime)return;lastFixTime=pos.timestamp;lastPosition=pos;gpsStatus='RECEIVED'
   },()=>{if(current(g)){lastPosition=null;gpsStatus='ERROR'}},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
   // GPS does not depend on either sensor. BLE pairing itself is not performed.
   let roles,known;try{roles=readRoles(storage);known=typeof nav.bluetooth?.getDevices==='function'?await nav.bluetooth.getDevices():[]}catch{roles={heart:null,cadence:null};known=[];bleStatus='UNAVAILABLE'}
   if(!current(g))throw Error('SOURCE-INTERROMPUE');
   if(!Array.isArray(known))known=[];
   const gate=new SerialGate();for(const kind of kinds){const ch=makeChannel(kind,{gate,clock:monotonic});channels[kind]=ch;const device=findKnown(known,roles[kind]);const signal=abort.signal;
    // Unhandled asynchronous native failure never becomes an inferred reading.
    tasks.push(Promise.resolve().then(()=>ch.run(device,signal)).catch(()=>{}))
   }
   if(bleStatus!=='UNAVAILABLE')bleStatus='KNOWN-DEVICES-ONLY';state='READY';return status()
  }catch(e){if(current(g))void stop();throw e}
 }
 function status(){return {state,gps:gpsStatus,ble:bleStatus,...flags()}}
 function readWithHeading(){
  ck(state==='READY'&&visible(),'SOURCE-NON-PRETE');const now=clock.check(anchor).instantMs;
  const sample={at:now,position:lastPosition};
  for(const kind of kinds){
   const ch=channels[kind];let v={};try{v=ch?.view()??{}}catch{}
   const timestamp=v.linked&&v.valid?measuredAt(kind,ch):null;
   sample[kind]={linked:v.linked===true,valid:v.valid===true&&timestamp!==null,value:v.value,timestamp,zeroConfirmed:false}
  }
  const event=normalizeSample(sample),g=event.gps,h=sample.position?.coords?.heading;
  // A transient sidecar is generated from the very same fix, never serialized
  // into the journal. Both observed coordinates and sample time must match.
  const course=g.status==='OBSERVED'&&now>=g.timestamp&&now-g.timestamp<4000&&Number.isFinite(h)?Object.freeze({sampleAt:event.at,timestamp:g.timestamp,lat:g.lat,lon:g.lon,accuracyM:g.accuracyM,speedMps:g.speedMps,heading:h}):null;
  return {event,course}
 }
 function read(){return readWithHeading().event
 }
 function stop(){
  if(state==='IDLE')return Promise.resolve(status());
  if(state==='STOPPING')return settling??Promise.resolve(status());
  state='STOPPING';++generation;try{if(watch!==null)nav.geolocation.clearWatch(watch)}catch{}watch=null;lastPosition=null;lastFixTime=null;abort?.abort();gpsStatus='STOPPED';bleStatus='STOPPED';
  // The shared lease is retained until native GATT handshakes truly settle.
  const priorRelease=release;release=null;const pending=tasks.slice();
  settling=Promise.allSettled(pending).then(()=>{priorRelease?.();state='IDLE';channels={};tasks=[];anchor=null;abort=null;settling=null;return status()});
  return settling
 }
 return Object.freeze({start,stop,read,readWithHeading,status,sourceKind:'BROWSER-OBSERVATIONS',...flags()})
}

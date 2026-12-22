// R34H — isolated replay, not an actual COROS adapter or a BLE service.
// Inputs are synthetic telemetry, explicitly tagged. No device discovery,
// permission requests, network, persistence, route changes or prescription.
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,integer=Number.isSafeInteger;
const ms=n=>integer(n)&&n>=0;
const fields=Object.freeze({
 heart:{unit:'bpm',min:25,max:250,age:3500},
 cadence:{unit:'rpm',min:15,max:220,age:3500},
 speed:{unit:'m/s',min:0,max:35,age:4000},
 altitude:{unit:'m',min:-500,max:9000,age:4000},
 grade:{unit:'%',min:-30,max:30,age:3000},
 distance:{unit:'m',min:0,max:Number.MAX_SAFE_INTEGER,age:4000}
});
const modes=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS'];
const sourceModes=['DIRECT','DURA-FIXTURE'];
const own=(o,a)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===a.length&&a.every(k=>Object.hasOwn(o,k));
const flat=()=>({gradeQualified:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false,physicalDuraObserved:false,realProtocolAvailable:false,simulationOnly:true});
const blank=(status='UNAVAILABLE')=>({status,source:null,value:null,unit:null,measuredAt:null,newMeasurement:false});
const range=(v,lo,hi)=>finite(v)&&v>=lo&&v<=hi;
const same=(a,b)=>a?.value===b?.value&&a?.unit===b?.unit&&a?.measuredAt===b?.measuredAt&&a?.zeroConfirmed===b?.zeroConfirmed;
const clean=(k,o,now,source,previous)=>{
 const p=fields[k];
 if(o===null)return null;
 ck(own(o,['value','unit','measuredAt','zeroConfirmed'])&&typeof o.zeroConfirmed==='boolean'&&o.unit===p.unit&&ms(o.measuredAt)&&o.measuredAt<=now,'FRAME-FIELD-'+k);
 const zero=k==='cadence'&&o.value===0&&o.zeroConfirmed;
 ck((range(o.value,p.min,p.max)||zero)&&o.zeroConfirmed===zero,'FRAME-VALUE-'+k);
 ck(!previous||o.measuredAt>previous.measuredAt||o.measuredAt===previous.measuredAt&&same(o,previous),'FIELD-CLOCK-'+k);
 ck(k!=='distance'||!previous||o.value>=previous.value,'DISTANCE-RESET');
 return {value:o.value,unit:o.unit,measuredAt:o.measuredAt,zeroConfirmed:o.zeroConfirmed,source};
};
function render(k,o,now,shown,status='FIXTURE-CANDIDATE'){
 if(!o)return blank();
 if(now-o.measuredAt>fields[k].age)return blank('STALE');
 const newMeasurement=shown[k]!==o.measuredAt;shown[k]=o.measuredAt;
 return {value:o.value,unit:o.unit,measuredAt:o.measuredAt,source:o.source,zeroConfirmed:o.zeroConfirmed,newMeasurement,status};
}
function phoneFix(e){
 const g=e.gps;
 if(g?.status!=='OBSERVED'||!ms(g.timestamp)||g.timestamp>e.at||e.at-g.timestamp>=4000||
    !range(g.lat,-90,90)||!range(g.lon,-180,180)||!range(g.accuracyM,.001,25))return null;
 return {source:'PHONE-GPS',timestamp:g.timestamp,lat:g.lat,lon:g.lon,accuracyM:g.accuracyM,altitudeM:range(g.altitudeM,-500,9000)?g.altitudeM:null,altitudeAccuracyM:range(g.altitudeAccuracyM,0,100000)?g.altitudeAccuracyM:null,speedMps:range(g.speedMps,0,35)?g.speedMps:null};
}
function direct(k,e){
 const b=e[k],p=fields[k],zero=k==='cadence'&&b?.value===0&&b.zeroConfirmed===true;
 if(b?.status!=='OBSERVED'||!ms(b.timestamp)||b.timestamp>e.at||e.at-b.timestamp>p.age||
    !(range(b.value,p.min,p.max)||zero)||b.zeroConfirmed!==zero)return null;
 return {value:b.value,unit:p.unit,measuredAt:b.timestamp,zeroConfirmed:zero,source:k==='heart'?'POLAR-DIRECT':'WAHOO-DIRECT'};
}
const derived=(k,g)=>g&&finite(g[k==='speed'?'speedMps':'altitudeM'])?{value:g[k==='speed'?'speedMps':'altitudeM'],unit:fields[k].unit,measuredAt:g.timestamp,zeroConfirmed:false,source:g.source}:null;
function comparison(k,a,b){
 if(!a||!b||Math.abs(a.measuredAt-b.measuredAt)>1000)return 'NOT-COMPARABLE';
 // Population/runtime calibration not established. Do not average or multiply confidence.
 return Math.abs(a.value-b.value)>(k==='heart'?5:3)?'DISAGREE':'DESCRIPTIVE-AGREEMENT';
}
// A missing official documented interface is a real blocking condition for real DURA.
// This probe does not discover or promise one.
export function liveDuraAvailability(){return {status:'NO-PUBLIC-LIVE-INTERFACE-ESTABLISHED',duraScreenMirrorEstablished:false,extenderDuraCompatibilityEstablished:false,phoneNavigationIndependent:true,...flat()}}
export function createDuraFusionReplay({mode,explicit=false,fixtureOnly=false}={}){
 ck(explicit===true&&fixtureOnly===true&&modes.includes(mode),'FIXTURE-ONLY');
 let source=null,epoch=null,packet=null,highest=-1,lastRead=-1,hold=false,values={},history={},shown={},directShown={},lastDirect={},usedEpochs=new Set();
 const clear=()=>{packet=null;highest=-1;values={};history={};shown={};hold=false;directShown={};lastDirect={}};
 function select({source:next,atRest=false,explicit=false,sessionEpoch=null}={}){
  ck(explicit===true&&atRest===true&&sourceModes.includes(next),'SOURCE-SELECTION-A-L-ARRET');
  ck(next==='DIRECT'?sessionEpoch===null:typeof sessionEpoch==='string'&&sessionEpoch.length>0&&sessionEpoch.length<=100&&!usedEpochs.has(sessionEpoch),'FIXTURE-EPOCH');
  if(next==='DURA-FIXTURE')usedEpochs.add(sessionEpoch);source=next;epoch=sessionEpoch;clear();return status();
 }
 function disconnect(){if(source==='DURA-FIXTURE'){hold=true;values={};packet=null}return status()}
 function status(){return {mode,source,telemetryStatus:source===null?'UNSELECTED':source==='DIRECT'?'DIRECT':hold?'HOLD-RESELECT-AT-REST':packet?'FIXTURE-FRAME':'WAIT-FIXTURE',navigationSource:'PHONE-GPS',...flat()}}
 function ingest(frame,now){
  if(source!=='DURA-FIXTURE'||hold||frame===null)return;
  try{
   ck(own(frame,['schema','epoch','seq','receivedAt','fields'])&&frame.schema==='CCAI-DURA-FIXTURE-v1'&&frame.epoch===epoch&&integer(frame.seq)&&frame.seq>=0&&ms(frame.receivedAt)&&frame.receivedAt<=now&&own(frame.fields,Object.keys(fields)),'FIXTURE-FRAME');
   const copy=structuredClone(frame);
   if(frame.seq===highest){ck(packet&&frame.receivedAt===packet.receivedAt&&Object.keys(fields).every(k=>frame.fields[k]===null?packet.fields[k]===null:own(frame.fields[k],['value','unit','measuredAt','zeroConfirmed'])&&same(frame.fields[k],packet.fields[k])),'FRAME-REPLAY-CONFLICT');return}
   ck((highest===-1||frame.seq===highest+1)&&(!packet||frame.receivedAt>packet.receivedAt),'FRAME-SEQUENCE');
   const next={};
   for(const k of Object.keys(fields))next[k]=clean(k,frame.fields[k],frame.receivedAt,'DURA-FIXTURE',history[k]);
   values=next;for(const k of Object.keys(fields))if(next[k])history[k]=next[k];highest=frame.seq;packet=copy;
  }catch{disconnect()}
 }
 function read(event,{fixtureFrame=null}={}){
  ck(source!==null&&event?.kind==='SAMPLE'&&ms(event.at)&&event.at>lastRead,'REPLAY-CLOCK');lastRead=event.at;
  const g=phoneFix(event),observations={},compared={};
  ingest(fixtureFrame,event.at);
  for(const k of ['heart','cadence']){
   let d=direct(k,event),old=lastDirect[k];
   if(d&&old&&(d.measuredAt<old.measuredAt||d.measuredAt===old.measuredAt&&!same(d,old)))d=null;
   if(d)lastDirect[k]=d;
   const f=source==='DURA-FIXTURE'&&!hold&&values[k]&&event.at-values[k].measuredAt<=fields[k].age?values[k]:null;
   compared[k]=comparison(k,d,f);
   observations[k]=source==='DIRECT'?render(k,d,event.at,directShown,'DIRECT-DESCRIPTIVE'):compared[k]==='DISAGREE'?blank('CONFLICT'):hold?blank('HOLD'):render(k,values[k],event.at,shown);
  }
  for(const k of ['speed','altitude','grade','distance']){
   const d=(k==='speed'||k==='altitude')?derived(k,g):null;
   observations[k]=source==='DIRECT'?render(k,d,event.at,directShown,'PHONE-INDICATIVE'):hold?blank('HOLD'):render(k,values[k],event.at,shown);
  }
  // Navigation/recording use exactly the native phone position; DURA values are
  // a separate diagnostic sidecar and are NEVER written into the R32 journal.
  // A DURA disconnection, replay conflict, missing slope or stale sensor cannot
  // erase a valid phone fix. A missing phone fix cannot be fabricated from DURA.
  return {at:event.at,...status(),navigationFix:g,observations,comparisons:compared,
   routeGuidanceChanged:false,originalEventModified:false,automaticSourceSwitch:false,coachPrescriptionActive:false};
 }
 return Object.freeze({select,read,disconnect,status,...flat()})
}

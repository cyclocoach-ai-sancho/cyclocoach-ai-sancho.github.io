// R29: passive evidence; no coordinates, sensor identifiers or athlete readings exported.
import {fieldCriteria as C,protocolDigest} from './field-protocol-v2.mjs';
export const MAX_MS=6*3600*1000;
const finite=Number.isFinite,channels=['gps','heartLinked','heartValid','cadenceLinked','cadenceValid','allValid','hidden','visible'];
const modes=['SCREEN-HIDDEN-DECLARED','SCREEN-VISIBLE-DIMMED-DECLARED'];
const safe=()=>({activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,rawDataRetained:false});
export function percent(n){return Number.isInteger(n)&&n>=0&&n<=100?n:null}
const batteryRate=(a,b,t)=>a===null||b===null||b>a||t<=0?null:(a-b)*3600000/t;
const fraction=(n,d)=>d>0?n/d:null;
export function createEvidence(start,{battery=null,mode,initialVisibility='visible',storage=null}={}){
 if(!finite(start)||!modes.includes(mode)||!['visible','hidden'].includes(initialVisibility))throw Error('PARAMETRES');
 const state={schema:'CCAI-passive-evidence-v2',protocolDigest,mode,elapsedMs:0,observedMs:0,unobservedMs:0,longestTickGapMs:0,longestGpsUnavailableOrUnobservedMs:0,clockFaults:0,networkSeen:false,visibilityTransitions:0,gpsFixes:0,gpsRejected:0,gpsErrors:0,
  counts:Object.fromEntries(channels.map(x=>[x,0])),ble:Object.fromEntries(['heart','cadence'].map(k=>[k,{connections:0,losses:0,firstValidMs:null,reconnections:0,maxLinkReconnectMs:null,maxValidReconnectMs:null,unresolvedLoss:false,validPackets:0}])),
  batteryStart:percent(battery),batteryEnd:null,storageStart:storage,reason:'checkpoint',...safe()};
 let last=start,prev=null,gpsUnavailable=0,visibility=initialVisibility;
 const pending={heart:{link:null,valid:null},cadence:{link:null,valid:null}};
 function tick(now,v={}){
  if(!finite(now)||now<last){state.clockFaults++;prev=null;return}
  const dt=now-last;last=now;state.elapsedMs=Math.round(now-start);if(!dt)return;
  state.longestTickGapMs=Math.max(state.longestTickGapMs,Math.round(dt));
  const h=v.heartLinked===true,c=v.cadenceLinked===true,g=v.gps===true,hv=h&&v.heartValid===true,cv=c&&v.cadenceValid===true;
  const cur={gps:g,heartLinked:h,heartValid:hv,cadenceLinked:c,cadenceValid:cv,allValid:g&&hv&&cv,hidden:v.hidden===true,visible:v.hidden===false};
  const contiguous=dt<=1500&&prev!==null;
  // A tick never backfills missed time; two bounding valid observations are needed.
  if(contiguous){state.observedMs+=dt;for(const k of channels)if(prev[k]&&cur[k])state.counts[k]+=dt}else state.unobservedMs+=dt;
  if(contiguous&&prev.gps&&cur.gps)gpsUnavailable=0;else{gpsUnavailable+=dt;state.longestGpsUnavailableOrUnobservedMs=Math.max(state.longestGpsUnavailableOrUnobservedMs,Math.round(gpsUnavailable))}
  prev=cur;if(v.online===true)state.networkSeen=true;
 }
 function ble(kind,event,now){
  const b=state.ble[kind],p=pending[kind];if(!b||!finite(now)||now<start)return;
  if(event==='Perte GATT'){b.losses++;if(p.link===null)p.link=now;if(p.valid===null)p.valid=now;b.unresolvedLoss=true}
  else if(event==='Notifications actives'){b.connections++;if(p.link!==null&&now>=p.link){b.reconnections++;b.maxLinkReconnectMs=Math.max(b.maxLinkReconnectMs??0,Math.round(now-p.link));p.link=null}b.unresolvedLoss=p.link!==null||p.valid!==null}
  else if(event==='Première mesure valide'){if(b.firstValidMs===null)b.firstValidMs=Math.round(now-start);if(p.valid!==null&&now>=p.valid){b.maxValidReconnectMs=Math.max(b.maxValidReconnectMs??0,Math.round(now-p.valid));p.valid=null}b.unresolvedLoss=p.link!==null||p.valid!==null}
 }
 function gps(_mode,valid){if(valid===true)state.gpsFixes++;else state.gpsRejected++}
 function setVisibility(value){if(value!=='visible'&&value!=='hidden')return;if(value!==visibility){visibility=value;state.visibilityTransitions++;if(prev)prev={...prev,hidden:false,visible:false}}}
 function snapshot({reason='checkpoint',batteryEnd=null,packets={},storageEnd=null,noChargingConfirmed=false,wakeLockStatus='NOT-REQUESTED'}={}){
  const a=structuredClone(state);a.reason=reason;a.batteryEnd=percent(batteryEnd);a.storageEnd=storageEnd;a.elapsedMs=Math.round(state.elapsedMs);a.observedMs=Math.round(state.observedMs);a.unobservedMs=Math.round(state.unobservedMs);
  for(const k of channels)a.counts[k]=Math.round(state.counts[k]);for(const k of ['heart','cadence'])a.ble[k].validPackets=Number.isSafeInteger(packets[k])&&packets[k]>=0?packets[k]:0;
  a.noChargingConfirmed=noChargingConfirmed===true;a.wakeLockStatus=['NOT-REQUESTED','ACQUIRED','UNAVAILABLE','REFUSED','RELEASED'].includes(wakeLockStatus)?wakeLockStatus:'UNKNOWN';a.batteryPercentagePointsPerHour=a.noChargingConfirmed?batteryRate(a.batteryStart,a.batteryEnd,a.elapsedMs):null;a.coverage=Object.fromEntries(channels.map(k=>[k,fraction(a.counts[k],a.elapsedMs)]));a.observedFraction=fraction(a.observedMs,a.elapsedMs);a.cadenceUnknownMs=Math.max(0,a.elapsedMs-a.counts.cadenceValid);a.completionObserved=reason==='arret-volontaire';a.processTerminationCount=null;a.screenPhysicalStateVerified=false;a.continuousSessionProven=false;
  a.pilot=reviewCondition(a);return a;
 }
 return {tick,gps,ble,snapshot,gpsError(){state.gpsErrors++},visibility:setVisibility,network(){state.networkSeen=true}};
}
export function reviewCondition(r){
 const reasons=[];
 if(r.elapsedMs<C.minMinutesPerCondition*60000)reasons.push('DUREE');
 if(!r.completionObserved)reasons.push('FIN-NON-CONFIRMEE');
 if(r.networkSeen||r.clockFaults)reasons.push('RESEAU-OU-HORLOGE');
 const requireFraction=(v,t,reason)=>{if(!finite(v)||v<t)reasons.push(reason)};
 requireFraction(r.observedFraction,C.minObservedFraction,'TEMPS-OBSERVE');
 requireFraction(r.coverage.gps,C.minGpsAvailableFraction,'GPS-COUVERTURE');
 if(r.longestGpsUnavailableOrUnobservedMs>C.maxGpsUnobservedOrUnavailableMs)reasons.push('GPS-COUPURE');
 requireFraction(r.coverage.heartLinked,C.minHeartLinkedFraction,'POLAR-LIAISON');
 requireFraction(r.coverage.cadenceLinked,C.minCadenceLinkedFraction,'WAHOO-LIAISON');
 requireFraction(r.coverage.heartValid,C.minHeartValidFraction,'POLAR-MESURE');
 for(const k of ['heart','cadence']){const b=r.ble[k];if(b.firstValidMs===null)reasons.push(k.toUpperCase()+'-PREMIERE-MESURE');if(b.unresolvedLoss||b.maxLinkReconnectMs>C.maxReconnectMs||b.maxValidReconnectMs>C.maxReconnectMs)reasons.push(k.toUpperCase()+'-RECONNEXION')}
 requireFraction(r.coverage[r.mode===modes[0]?'hidden':'visible'],C.minDeclaredVisibilityFraction,'VISIBILITE');
 if(!finite(r.batteryPercentagePointsPerHour))reasons.push('BATTERIE-NON-COMPARABLE');
 // Cadence valid duration is descriptive: no cadence rotation cannot be distinguished from absent measurement by all CSC sensors.
 return {status:reasons.length?'REVIEW':'PILOT-CRITERIA-OK',reasons,screenPhysicalStateVerified:false,...safe()};
}
export function compareConditions(reports){
 const a=reports?.find(r=>r?.mode===modes[0]),b=reports?.find(r=>r?.mode===modes[1]);
 if(!a||!b)return {status:'REVIEW',reasons:['DEUX-CONDITIONS-REQUISES'],...safe()};
 const reasons=[];
 if(a.protocolDigest!==protocolDigest||b.protocolDigest!==protocolDigest||a.pilot?.status!=='PILOT-CRITERIA-OK'||b.pilot?.status!=='PILOT-CRITERIA-OK')reasons.push('CONDITION-NON-VALIDEE');
 if(a.elapsedMs+b.elapsedMs<C.minTotalMinutes*60000)reasons.push('DUREE-TOTALE');
 return {status:reasons.length?'REVIEW':'PILOT-CRITERIA-OK',reasons,totalMinutes:(a.elapsedMs+b.elapsedMs)/60000,screenPhysicalStateVerified:false,continuousThreeHourSessionProven:false,sameRideProven:false,batteryRates:{hidden:a.batteryPercentagePointsPerHour,visible:b.batteryPercentagePointsPerHour},...safe()};
}
// The browser can report only a reload observation or recovery of an incomplete checkpoint.
// Abrupt process termination and unrecorded reloads may be indistinguishable.
export function recoveryInfo(report,navigationType){
 return {checkpointIncomplete:report?.reason==='checkpoint',reloadObserved:navigationType==='reload',observedReloadsLowerBound:navigationType==='reload'?1:0,processTerminationConfirmed:false,processTerminationCount:null};
}
export function storageSnapshot({persisted=null,usage=null,quota=null,request='NOT-REQUESTED'}={}){
 const valid=finite(usage)&&finite(quota)&&usage>=0&&quota>0&&usage<=quota;
 return {persisted:typeof persisted==='boolean'?persisted:null,usageBytes:valid?Math.round(usage):null,quotaBytes:valid?Math.round(quota):null,availableEstimateBytes:valid?Math.round(quota-usage):null,request:['NOT-REQUESTED','GRANTED','DENIED','UNAVAILABLE','ERROR'].includes(request)?request:'ERROR',
  warning:!valid?'QUOTA-UNKNOWN':usage/quota>=.8||quota-usage<500*1024**2?'SPACE-LOW':persisted!==true?'PERSISTENCE-NOT-CONFIRMED':'ESTIMATE-ONLY',storageGuaranteed:false};
}

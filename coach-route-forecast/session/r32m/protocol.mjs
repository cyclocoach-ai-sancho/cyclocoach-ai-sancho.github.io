// R32M independent screen-on protocol, not a replacement or positive result
// for the historical two-condition R29A5 procedure.
import {createEvidence,percent} from '../passive-evidence-v2.mjs';
import {createExtraEvidence} from '../v9/extra-evidence.mjs';
export const durations=Object.freeze([30,60,90,180]);
export const criteria=Object.freeze({observed:.95,gps:.95,gpsGapMs:30000,heartLinked:.95,heartValid:.9,cadenceLinked:.95,reconnectMs:60000,visible:.9});
export const protocol='R32M-ecran-allume-v1';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
export function timeMarkers(minutes){ck(durations.includes(minutes),'DUREE');return [1,2,3,4].map(n=>minutes*60000*n/4)}
export function readiness({offline,visible,soundConfirmed,heart,cadence,gpsFresh,anchored,wakeStatus}={}){
 const missing=[];
 if(offline!==true)missing.push('MODE-AVION');if(visible!==true)missing.push('PAGE-MASQUEE');if(soundConfirmed!==true)missing.push('SON');
 if(heart?.linked!==true||heart?.valid!==true)missing.push('POLAR-MESURE');
 if(cadence?.linked!==true)missing.push('WAHOO-LIAISON');
 if(gpsFresh!==true||anchored!==true)missing.push('DEPART-GPS');
 if(wakeStatus!=='ACQUIRED')missing.push('MAINTIEN-ECRAN');
 return {ready:!missing.length,missing,cadenceMeasurementConfirmed:cadence?.linked===true&&cadence?.valid===true};
}
export function createIntegratedEvidence(start,{minutes,battery,storage,routeDeclared,context={},gpxRequested=false}={}){
 ck(durations.includes(minutes)&&percent(battery)!==null&&routeDeclared===true,'PREPARATION');
 const base=createEvidence(start,{battery,mode:'SCREEN-VISIBLE-DIMMED-DECLARED',storage,initialVisibility:'visible'}),extra=createExtraEvidence(start,{routeDeclared:true});
 let marks=0,wakeLosses=0,wakeReacquisitions=0,hiddenStops=0,screenErrors=0,cadenceEver=false,heartEver=false,firstSimultaneousMs=null,maxProjectedProgressM=0;
 const marksAt=timeMarkers(minutes),version=x=>typeof x==='string'&&/^\d+(?:\.\d+){0,4}$/.test(x)&&x.length<=40?x:'UNKNOWN',one=(x,values)=>values.includes(x)?x:'UNKNOWN';
 const safeContext={android:version(context.android),chrome:version(context.chrome),displayMode:one(context.displayMode,['Onglet Chrome','Application installée']),batteryOptimization:one(context.batteryOptimization,['Désactivée vérifiée','Activée']),preciseLocation:one(context.preciseLocation,['Précise vérifiée','Approximative'])};
 function tick(now,v){
  base.tick(now,v);heartEver ||= v.heartLinked===true&&v.heartValid===true;cadenceEver ||= v.cadenceLinked===true&&v.cadenceValid===true;
  if(firstSimultaneousMs===null&&v.gps===true&&v.heartLinked===true&&v.heartValid===true&&v.cadenceLinked===true&&v.cadenceValid===true)firstSimultaneousMs=Math.max(0,Math.round(now-start));
  const previous=marks;while(marks<marksAt.length&&now-start>=marksAt[marks])marks++;return marks>previous?marks:0;
 }
 function fix(p,now,valid,display,ms){
  base.gps(display?.mode,valid);extra.fix(p,now,valid,display?.mode,ms);
  if(valid&&['SUR-TRACE','ARRIVEE-CANDIDATE'].includes(display?.mode)&&finite(display.progressM))maxProjectedProgressM=Math.max(maxProjectedProgressM,display.progressM);
 }
 function snapshot({reason='checkpoint',batteryEnd=null,noChargingConfirmed=false,storageEnd=null,wakeLockStatus='NOT-REQUESTED',packets={},guide={},cartography=null,hydration=null,followedSameRoute=null,soundStagesHeard=null,reloadObserved=false}={}){
  const r=base.snapshot({reason,batteryEnd,noChargingConfirmed,storageEnd,wakeLockStatus,packets});
  const reasons=[],want=minutes*60000,check=(v,t,code)=>{if(!finite(v)||v<t)reasons.push(code)};
  if(r.elapsedMs<want)reasons.push('DUREE-PARTIELLE');if(!r.completionObserved)reasons.push('FIN-NON-CONFIRMEE');if(r.networkSeen||r.clockFaults)reasons.push('RESEAU-OU-HORLOGE');
  check(r.observedFraction,criteria.observed,'TEMPS-OBSERVE');check(r.coverage.gps,criteria.gps,'GPS-COUVERTURE');if(r.longestGpsUnavailableOrUnobservedMs>criteria.gpsGapMs)reasons.push('GPS-COUPURE');
  check(r.coverage.heartLinked,criteria.heartLinked,'POLAR-LIAISON');check(r.coverage.heartValid,criteria.heartValid,'POLAR-MESURE');check(r.coverage.cadenceLinked,criteria.cadenceLinked,'WAHOO-LIAISON');
  for(const k of ['heart','cadence']){const b=r.ble[k];if(b.firstValidMs===null)reasons.push(k.toUpperCase()+'-PREMIERE-MESURE');if(b.unresolvedLoss||b.maxLinkReconnectMs>criteria.reconnectMs||b.maxValidReconnectMs>criteria.reconnectMs)reasons.push(k.toUpperCase()+'-RECONNEXION')}
  check(r.coverage.visible,criteria.visible,'VISIBILITE');if(wakeLosses||hiddenStops||wakeLockStatus!=='ACQUIRED')reasons.push('MAINTIEN-ECRAN');
  if(!heartEver||!cadenceEver||firstSimultaneousMs===null)reasons.push('CAPTEURS-SIMULTANES');
  if(screenErrors)reasons.push('AFFICHAGE');if(followedSameRoute!==true)reasons.push('PARCOURS-NON-CONFIRME');
  const count=k=>Number.isSafeInteger(cartography?.[k])&&cartography[k]>=0?cartography[k]:null;
  const mapEvidence={nativeFixes:count('nativeFixes'),estimatedFixes:count('estimatedFixes'),unconfirmedFixes:count('unconfirmedFixes'),zoomChanges:count('zoomChanges'),recentres:count('recentres'),overviewChanges:count('overviewChanges'),fullscreenAccepted:count('fullscreenAccepted'),fullscreenRefused:count('fullscreenRefused'),fullscreenObserved:typeof cartography?.fullscreenObserved==='boolean'?cartography.fullscreenObserved:null,viewBudgetFixes:count('viewBudgetFixes'),viewWidth:[300,600,1200].includes(cartography?.viewWidth)?cartography.viewWidth:null,rawCourseRetained:false,terrainValidated:false};
  const hCount=k=>Number.isSafeInteger(hydration?.[k])&&hydration[k]>=0?hydration[k]:null;
  const hydrationEvidence={periodMs:600000,rollingMs:hCount('rollingMs'),slots:hCount('slots'),requests:hCount('requests'),ended:hCount('ended'),cancelled:hCount('cancelled'),errors:hCount('errors'),skippedUnavailable:hCount('skippedUnavailable'),skippedInterrupted:hCount('skippedInterrupted'),skippedExpired:hCount('skippedExpired'),voiceStatus:['NOT-CHECKED','VERIFIED','ABSENT','REVIEW','AUDIO-REVIEW'].includes(hydration?.voiceStatus)?hydration.voiceStatus:'UNKNOWN',voiceSource:['R22Q','FICHIER'].includes(hydration?.voiceSource)?hydration.voiceSource:null,voiceTestCompleted:hydration?.voiceTestCompleted===true,voiceConfirmed:hydration?.voiceStatus==='VERIFIED'&&hydration?.voiceTestCompleted===true&&hydration?.voiceConfirmed===true,heard:['all','some','none','no-slot'].includes(hydration?.heard)?hydration.heard:null,rawPositionRetained:false,physicalAudibilityProven:false,coachActivated:false};
  // No global qualification, even when individual observational criteria meet the pilot thresholds.
  return {...r,mode:'R32M-SCREEN-ON',protocolDigest:protocol,pilot:{status:'REVIEW',reasons:['PROTOCOLE-R32M-DISTINCT'],activationAuthorized:false},
   integrated:{revision:protocol,plannedMinutes:minutes,context:safeContext,sourceVerified:true,gpxDownloadRequested:gpxRequested===true,routeDeclared:true,followedSameRoute:followedSameRoute===true?true:followedSameRoute===false?false:null,
    stageMarkersReached:marks,wakeLosses,wakeReacquisitions,hiddenStops,screenErrors,heartMeasurementObserved:heartEver,cadenceMeasurementObserved:cadenceEver,firstSimultaneousMs,maxProjectedProgressM:Math.round(maxProjectedProgressM),soundStagesHeard:soundStagesHeard===true?true:soundStagesHeard===false?false:null,cartography:mapEvidence,hydration:hydrationEvidence,guide,observations:{status:reasons.length?'REVIEW':'CRITERES-OBSERVATION-OK',reasons},threeHourScreenOnObserved:minutes===180&&r.elapsedMs>=10800000&&r.observedFraction>=criteria.observed&&r.coverage.visible>=criteria.visible&&r.completionObserved,legacyTwoConditionsQualified:false,routeIdentityProven:false,navigationAuthorized:false,coachActivated:false,reloadObserved:reloadObserved===true,processTerminationCount:null},
   extra:extra.snapshot(start+r.elapsedMs),rawDataRetained:false,activationAuthorized:false,navigationAuthorized:false,cadenceTarget:null,voiceAllowed:false};
 }
 return {tick,fix,ble:base.ble,gpsError:base.gpsError,visibility:base.visibility,network:base.network,snapshot,wakeLoss(){wakeLosses++},wakeReacquired(){wakeReacquisitions++},hidden(){hiddenStops++},screenError(){screenErrors++}};
}

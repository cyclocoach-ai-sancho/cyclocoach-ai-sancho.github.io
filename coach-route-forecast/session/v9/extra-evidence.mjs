// Passive supplementary observations. No coordinates, raw athlete measurements,
// route geometry, sensor identifiers or guidance outputs in this report.
const finite=Number.isFinite,modeNames=['GPS-INDISPONIBLE','GPS-DISCONTINU','REPRISE-A-CONFIRMER','ARRIVEE-CANDIDATE','SUR-TRACE','POSITION-AMBIGUE','DEPART-NON-CORROBORE','PROXIMITE-INCERTAINE','ECART-A-CONFIRMER','HORS-TRACE-SANS-ASSOCIATION','HORS-TRACE-SANS-RACCORDEMENT','RACCORDEMENT-CANDIDAT'];
const count=()=>({le5:0,le12:0,le25:0,gt25:0,unknown:0});
export function createExtraEvidence(start,{routeDeclared=false}={}){
 if(!finite(start))throw Error('CLOCK');
 const s={schema:'CCAI-R29A5-extra-evidence-v1',phoneStartUnixMs:Math.round(start),phoneEndUnixMs:null,callbackCount:0,uniqueTimestampCount:0,duplicateOrOutOfOrderCallbacks:0,acceptedUniqueFixes:0,firstAcceptedFixDelayMs:null,maxGapBetweenAcceptedFixTimestampsMs:null,accuracyBinsM:count(),rejection:{invalidCoordinates:0,staleOrFuture:0,accuracy:0,other:0},gpsAltitudeAvailable:0,gpsAltitudeAccuracyAvailable:0,gpsSpeedAvailable:0,gpsHeadingAvailable:0,routeDeclared:routeDeclared===true,routeModes:{},routeTransitions:0,firstOnTraceDelayMs:null,routeObserverErrors:0,observerCalls:0,observerDurationMaxMs:null,observerDurationTotalMs:0,rawDataRetained:false,routeGuidanceActive:false,activationAuthorized:false};
 let lastTimestamp=null,lastAccepted=null,lastMode=null;
 function fix(p,now,valid,mode=null,observerMs=null){
  s.callbackCount++;
  const c=p?.coords,t=p?.timestamp;
  const a=c?.accuracy;
  const coordinateOK=finite(c?.latitude)&&Math.abs(c.latitude)<=90&&finite(c?.longitude)&&Math.abs(c.longitude)<=180;
  const fresh=finite(now)&&finite(t)&&t<=now+1000&&now-t<=10000;
  if(fresh&&lastTimestamp!==null&&t<=lastTimestamp){s.duplicateOrOutOfOrderCallbacks++;return}
  if(fresh){lastTimestamp=t;s.uniqueTimestampCount++}
  if(coordinateOK&&fresh)s.accuracyBinsM[!finite(a)||a<=0?'unknown':a<=5?'le5':a<=12?'le12':a<=25?'le25':'gt25']++;
  if(!valid){if(!coordinateOK)s.rejection.invalidCoordinates++;else if(!fresh)s.rejection.staleOrFuture++;else if(!finite(a)||a<=0||a>12)s.rejection.accuracy++;else s.rejection.other++;return}
  if(!coordinateOK||!fresh||!finite(a)||a<=0||a>12)return;
  s.acceptedUniqueFixes++;if(s.firstAcceptedFixDelayMs===null)s.firstAcceptedFixDelayMs=Math.max(0,Math.round(now-start));
  if(lastAccepted!==null)s.maxGapBetweenAcceptedFixTimestampsMs=Math.max(s.maxGapBetweenAcceptedFixTimestampsMs??0,Math.round(t-lastAccepted));lastAccepted=t;
  if(finite(c.altitude))s.gpsAltitudeAvailable++;if(finite(c.altitudeAccuracy)&&c.altitudeAccuracy>=0)s.gpsAltitudeAccuracyAvailable++;if(finite(c.speed)&&c.speed>=0)s.gpsSpeedAvailable++;if(finite(c.heading)&&c.heading>=0&&c.heading<360)s.gpsHeadingAvailable++;
  if(s.routeDeclared&&modeNames.includes(mode)){s.routeModes[mode]=(s.routeModes[mode]??0)+1;if(lastMode!==null&&mode!==lastMode)s.routeTransitions++;lastMode=mode;if(s.firstOnTraceDelayMs===null&&(mode==='SUR-TRACE'||mode==='ARRIVEE-CANDIDATE'))s.firstOnTraceDelayMs=Math.max(0,Math.round(now-start))}
  if(s.routeDeclared&&finite(observerMs)&&observerMs>=0){s.observerCalls++;s.observerDurationTotalMs+=observerMs;s.observerDurationMaxMs=Math.max(s.observerDurationMaxMs??0,observerMs)}
 }
 return {fix,error(){s.routeObserverErrors++},snapshot(now){const a=structuredClone(s);a.phoneEndUnixMs=finite(now)&&now>=start?Math.round(now):null;a.observerDurationMeanMs=a.observerCalls?a.observerDurationTotalMs/a.observerCalls:null;return a}};
}

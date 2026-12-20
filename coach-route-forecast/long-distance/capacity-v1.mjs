// Pilot capacity policy, not a product distance limit; no runtime activation.
export const pilot=Object.freeze({testDistancesKm:[90,120,150,180,200],sessionHours:24,maxRoutePoints:100000,matchSamples:120000,matchWork:8000000});
export function distanceRequest({minKm,maxKm}={}){
 if(!Number.isFinite(minKm)||!Number.isFinite(maxKm)||minKm<=0||maxKm<minKm)throw Error('DISTANCE-DEMANDEE');
 return {minKm,maxKm,benchmarkEnvelopeKm:200,withinBenchmarkedEnvelope:maxKm<=200,activationAuthorized:false};
}
// Keep the observation duration independent of distance and sport prescription.
export function durationRequest({hours}={}){
 if(!Number.isFinite(hours)||hours<=0)throw Error('DUREE-DEMANDEE');
 const limitMs=pilot.sessionHours*3600*1000;
 return {requestedMs:hours*3600*1000,limitMs,supportedInPilot:hours<=pilot.sessionHours,activationAuthorized:false};
}
export function durationState(elapsedMs,limitMs){
 if(!Number.isFinite(elapsedMs)||elapsedMs<0||!Number.isFinite(limitMs)||limitMs<=0)throw Error('HORLOGE');
 return {state:elapsedMs>=limitMs?'LIMITE-PILOTE':elapsedMs>=limitMs-1800000?'SAUVEGARDE-AVANT-LIMITE':'OBSERVATION-POSSIBLE',activationAuthorized:false};
}

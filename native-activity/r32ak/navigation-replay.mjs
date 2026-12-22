// R32AK: re-read one durable journal, not a second recorder. Pure observation
// replay; no GPS/BLE, persistence, screen, sound or routing activation.
import {verifyJournal,validDigest} from '../r32r/journal.mjs';
import {normalize} from '../../coach-route-forecast/session/package-r29-multi-v1.mjs';
import {buildTrace,createObserver} from '../../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {prepareJunctions,createNavigationAudit,safeNavigationAudit} from '../../coach-route-forecast/session/r32n/junction-audit.mjs';
import {prepareAltitudeProfile,createAscentObservation,safeAltitudeAudit} from '../../coach-route-forecast/session/r32o/altitude-profile.mjs';
import {createCourse} from '../../coach-route-forecast/session/r32l/camera.mjs';
const schema='CCAI-R32AK-journal-navigation-replay-v1',ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const flags=()=>({activityCountIncrement:0,reportReplaced:false,routeChanged:false,routeIdentityProven:false,navigationAuthorized:false,gradeQualified:false,coachPrescriptionActive:false,activationAuthorized:false,cadenceTarget:null,voiceAllowed:false,rawCoordinatesRetained:false,physicalScreenObserved:false,soundObserved:false,physicalSensorsValidated:false});
const active=s=>ck(!s?.aborted,'INTERROMPU'),safeModes=new Set(['SUR-TRACE','ARRIVEE-CANDIDATE']);
function summary(status,reason,binding=null,computed={}){
 return {schema,status,reason,binding,source:'DURABLE-JOURNAL-REPLAY',...computed,...flags(),notObserved:['ECRAN-REEL','BIPS-REELS','VOIX-HYDRATATION','MAINTIEN-ECRAN','CAP-NATIF','GUIDAGE-QUALIFIE','PENTE-PHYSIQUE','RESTRICTIONS-V4']};
}
function normalized(item){try{return normalize(item)}catch{return null}}
export async function replayJournalNavigation({header,rows,context=null,prepared=null,explicit=false,signal}={}){
 ck(explicit===true,'CONSENTEMENT');active(signal);
 const v=await verifyJournal(header,rows);active(signal);
 ck(v.header.status==='STOPPED','ACTIVITE-NON-ARRETEE');
 // IDs/digests are local provenance links, not a public report or route proof.
 const binding={activityId:v.header.id,sourceHead:v.header.head,contextDigest:null};
 if(context===null)return summary('NON-APPLICABLE','SORTIE-SANS-PARCOURS',binding);
 ck(v.header.provenance==='DEVICE'&&context.actualActivityCreated===true&&context.status==='STOPPED'&&context.selectionReplayed===true&&context.sourceHead===v.header.head&&context.binding?.activityId===v.header.id&&context.binding.startAt===v.header.startAt&&context.binding.expectedStartDigest===v.rows[0].digest&&validDigest(context.binding.contextDigest),'CONTEXTE-JOURNAL-DIFFERENT');
 binding.contextDigest=context.binding.contextDigest;
 if(!prepared)return summary('NON-OBSERVE','CARTE-PREPAREE-ABSENTE',binding);
 ck(prepared.verified===true&&prepared.sourceRevision==='R29A5'&&prepared.navigationAuthorized===false&&['generated','imported'].includes(prepared.source)&&prepared.index?.graph?.routingAuthorized===false&&prepared.index.graph.routeGuidanceActive===false,'SOURCE-PREPAREE-NON-VERIFIEE');
 const a=normalized(context.selectedGeometry),b=normalized(prepared.trace);
 // Exact ordered point/elevation identity, not proximity or guessed alignment.
 if(!a||!b||JSON.stringify(a)!==JSON.stringify(b))return summary('NON-OBSERVE','TRACE-DIFFERENTE-OU-NON-COMPARABLE',binding);
 const trace=buildTrace(b),observer=createObserver(b,prepared.index),audit=createNavigationAudit(prepareJunctions(trace,prepared.index),v.header.startAt);
 const altitude=createAscentObservation(prepareAltitudeProfile(b,trace,prepared.source),v.header.startAt),course=createCourse();
 const stats={samples:0,distinctUsableFixes:0,repeatedFixSamples:0,unusableFixSamples:0,backwardFixSamples:0,continuityResets:0,controlBreaks:0,projectedFixes:0,maxProjectedProgressM:null,projectedRemainingM:null,arrivalCandidateObserved:false};
 let lastFix=null,lastUsableSampleAt=null,lastProjected=null;
 function breakAt(t,mode='GPS-INDISPONIBLE'){
  observer.resetFix();audit.invalidate(t,mode);altitude.invalidate(t);course.invalidate();lastUsableSampleAt=null;lastProjected=null;stats.continuityResets++;
 }
 for(const {event:e} of v.rows){
  active(signal);
  if(e.kind==='START')continue;
  if(e.kind!=='SAMPLE'){
   if(e.kind!=='STOP'){stats.controlBreaks++;breakAt(e.at)}
   continue
  }
  stats.samples++;const g=e.gps;
  // R32O display used a max age of 4 s and 12 m precision. R32R carries
  // a last GPS fix in multiple samples: do not count a repeated notification.
  if(g.status!=='OBSERVED'||!finite(g.accuracyM)||g.accuracyM<=0||g.accuracyM>12||e.at-g.timestamp>4000){stats.unusableFixSamples++;breakAt(e.at);continue}
  if(lastFix!==null&&g.timestamp<=lastFix){
   if(g.timestamp===lastFix)stats.repeatedFixSamples++;else{stats.backwardFixSamples++;breakAt(e.at,'GPS-DISCONTINU')}
   continue
  }
  if(lastUsableSampleAt!==null&&(e.at-lastUsableSampleAt>4000||g.timestamp-lastFix>4000))breakAt(e.at,'GPS-DISCONTINU');
  lastFix=g.timestamp;lastUsableSampleAt=e.at;stats.distinctUsableFixes++;
  const raw={lat:g.lat,lon:g.lon,accuracy:g.accuracyM,timestamp:g.timestamp,speed:g.speedMps,heading:null};
  const r=observer.observe(raw,e.at);audit.observe(r,e.at,g.accuracyM);altitude.observe(r,e.at,g.accuracyM);course.update(raw,e.at);
  if(safeModes.has(r.mode)&&finite(r.progressM)&&finite(r.remainingM)){stats.projectedFixes++;stats.maxProjectedProgressM=Math.max(stats.maxProjectedProgressM??0,Math.round(r.progressM));lastProjected=Math.round(r.remainingM);stats.arrivalCandidateObserved||=r.mode==='ARRIVEE-CANDIDATE'}else lastProjected=null;
 }
 // Remaining distance at STOP is deliberately not a live navigation value.
 stats.projectedRemainingM=null;audit.end();altitude.end();active(signal);
 const estimated=course.summary();
 return summary('REJOUE','OBSERVATION-DESCRIPTIVE',binding,{stats,navigation:safeNavigationAudit(audit.summary()),altitude:safeAltitudeAudit(altitude.summary()),course:{estimatedFixes:estimated.estimatedFixes,unconfirmedFixes:estimated.unconfirmedFixes,nativeFixes:null,displayVerified:false},lastProjectionRemainingM:lastProjected,remainingAtStopQualified:false});
}

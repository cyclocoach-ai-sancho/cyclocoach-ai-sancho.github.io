// R34I — offline replay of committed R32 journal + exact route reservation.
// No navigation/recording writes, automatic guidance, prescription or BLE.
// Position uncertainty is a geometric proxy, not a calibrated physical bound.
import {prepareRoutePreview,previewForPosition,readPreviewGeometry,PREVIEW_STUDY} from './route-grade-preview.mjs';
import {verifyJournal} from '../../native-activity/r32r/journal.mjs';
import {verifyReservation} from '../../native-activity/r32ab/context.mjs';
import {verifyDeviceReservation,inspectTerrainRow} from '../../native-activity/r32ac/device-context.mjs';
import {buildTrace,createObserver,limits as observerLimits} from '../../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {forward} from '../legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {previewWithPersonalEvidence} from './personal-edge-grade.mjs';
import {isPreparedGeoTiff} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';

const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,integer=Number.isSafeInteger;
const flags=()=>({gradeQualified:false,currentGradeQualified:false,previewQualified:false,physicalPositionValidated:false,positionUncertaintyCalibrated:false,automaticRecalculation:false,routeChanged:false,journalChanged:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
export const POSITION_STUDY=Object.freeze({maxAccuracyM:12,maxAgeMs:4000,maxGapMs:4000,proxyExtraM:2,maxWidthM:28,historyMs:6000,minAdvanceM:1,backToleranceM:2,joinToleranceM:.05,maxSamples:250000,maxPerCell:1000});
const P=POSITION_STUDY,emptyIndex=()=>({graph:{routingAuthorized:false,routeGuidanceActive:false},xy:new Map(),adj:new Map(),grid:new Map(),edges:[]});
const no=(status)=>({status,currentBand:null,upcomingBand:null,transitionM:null,distanceRangeM:null,...flags()});
function interval(trace,xy,r){
 const key=Math.floor(xy[0]/observerLimits.cell)+','+Math.floor(xy[1]/observerLimits.cell);
 const segments=trace.grid.get(key)??[];if(segments.length>P.maxPerCell)return {status:'POSITION-BUDGET'};
 const intervals=[];
 for(const s of segments){
  const x=xy[0]-s.a[0],y=xy[1]-s.a[1],along=x*s.u[0]+y*s.u[1],perp=Math.abs(x*s.u[1]-y*s.u[0]);
  if(perp>r)continue;const half=Math.sqrt(Math.max(0,r*r-perp*perp)),lo=Math.max(0,along-half),hi=Math.min(s.len,along+half);
  if(lo<=hi)intervals.push([s.start+lo,s.start+hi]);
 }
 if(!intervals.length)return {status:'OFF-TRACE'};
 intervals.sort((a,b)=>a[0]-b[0]);const merged=[];
 for(const a of intervals){const z=merged.at(-1);if(z&&a[0]<=z[1]+P.joinToleranceM)z[1]=Math.max(z[1],a[1]);else merged.push(a.slice())}
 // Never use historical progress to hide another spatially plausible branch.
 if(merged.length!==1)return {status:'AMBIGUOUS-TRACE'};
 const [lowerM,upperM]=merged[0];return upperM-lowerM<=P.maxWidthM?{status:'INTERVAL',lowerM,upperM,centerM:(lowerM+upperM)/2}:{status:'POSITION-WIDE'};
}
// Pure candidate-position study on the exact prepared profile geometry.
// The journal binding is verified by replayBoundRoutePreview below.
export function createPreviewPositionReplay(profile,{explicit=false,lookaheadM=PREVIEW_STUDY.lookaheadM,personalMask=null}={}){
 ck(explicit===true&&finite(lookaheadM)&&lookaheadM>=0&&lookaheadM<=PREVIEW_STUDY.maxLookaheadM,'PREVIEW-CONSENTEMENT');
 const item=readPreviewGeometry(profile,{explicit:true}),trace=buildTrace(item);
 ck(Math.abs(trace.total-profile.distanceM)<.01,'PROFILE-DISTANCE-AXIS');
 const observer=createObserver(item,emptyIndex());let past=[],lastAt=null,lastGps=null;
 function reset(){past=[];lastAt=null;lastGps=null;observer.resetFix()}
 function accept(event){
  const refuse=(why)=>{reset();return no(why)};
  if(event?.kind!=='SAMPLE')return refuse('CONTROL-OR-BREAK');
  const g=event.gps,at=event.at;
  if(g?.status!=='OBSERVED'||!integer(at)||!integer(g.timestamp)||g.timestamp<0||g.timestamp>at||at-g.timestamp>=P.maxAgeMs||!finite(g.accuracyM)||g.accuracyM<=0||g.accuracyM>P.maxAccuracyM||!finite(g.lat)||!finite(g.lon))return refuse('GPS-UNAVAILABLE');
  if(lastAt!==null&&(at<=lastAt||at-lastAt>=P.maxGapMs||g.timestamp<=lastGps||g.timestamp-lastGps>=P.maxGapMs))return refuse('GPS-DISCONTINUOUS');
  lastAt=at;lastGps=g.timestamp;
  let xy;try{xy=forward(g.lat,g.lon)}catch{return refuse('GPS-OUTSIDE')}
  const p=interval(trace,xy,g.accuracyM+P.proxyExtraM);
  if(p.status!=='INTERVAL')return refuse(p.status);
  const old=past.at(-1);
  if(old&&p.centerM<old.centerM-P.backToleranceM)return refuse('DIRECTION-NOT-FORWARD');
  const o=observer.observe({lat:g.lat,lon:g.lon,accuracy:g.accuracyM,timestamp:g.timestamp},at);
  if(o.mode!=='SUR-TRACE'||o.progressM<p.lowerM-P.joinToleranceM||o.progressM>p.upperM+P.joinToleranceM)return refuse('R32-PROJECTION-UNCERTAIN');
  past=past.filter(x=>g.timestamp-x.at<=P.historyMs);
  // Current interval must be strictly beyond an earlier continuous interval
  // AND there must be recent movement; a stale position or reverse travel
  // does not inherit a future-approach result.
  const forwardObserved=past.some(x=>p.lowerM>x.upperM+P.minAdvanceM)&&old&&p.centerM>old.centerM+P.minAdvanceM;
  past.push({...p,at:g.timestamp});
  if(!forwardObserved)return no('DIRECTION-UNCONFIRMED');
  const position={routeId:profile.routeId,revision:profile.revision,identity:profile.identity,lowerM:p.lowerM,upperM:p.upperM,onRoute:true,forward:true,fresh:true,unique:true};
  const r=personalMask===null?previewForPosition(profile,position,{lookaheadM}):previewWithPersonalEvidence(profile,position,personalMask,{lookaheadM});
  return {...r,positionProxyWidthM:p.upperM-p.lowerM,...flags()};
 }
 return Object.freeze({accept,reset,...flags()});
}
function summarize(profile,rows,opts){
 const tracker=createPreviewPositionReplay(profile,opts),counts={},leads=new Map();let samples=0,current=0,upcoming=0;
 for(const {event} of rows){
  ck(!opts.signal?.aborted,'INTERRUPTED');
  if(event.kind!=='SAMPLE'){tracker.reset();continue}
  ck(++samples<=P.maxSamples,'REPLAY-BUDGET');
  const r=tracker.accept(event);counts[r.status]=(counts[r.status]??0)+1;
  if(r.currentBand!==null)current++;
  if(r.upcomingBand!==null){upcoming++;const k=r.transitionM;const [lo,hi]=r.distanceRangeM,prior=leads.get(k);if(!prior||lo>prior.minLeadM)leads.set(k,{transitionM:k,minLeadM:lo,maxLeadM:hi,fromBand:r.currentBand,toBand:r.upcomingBand})}
 }
 const knownM=profile.blocks.reduce((n,b)=>n+(b.band!==null?b.endM-b.startM:0),0);
 return {sampleCount:samples,currentDescriptiveSamples:current,upcomingDescriptiveSamples:upcoming,statusCounts:counts,profileKnownM:knownM,profileDistanceM:profile.distanceM,previewedDistinctTransitions:leads.size,leadCandidates:[...leads.values()].sort((a,b)=>a.transitionM-b.transitionM),...flags()};
}
// Reopen reservation and journal independently. Imported GPX and selected
// item index are re-read from the exact archived artifact. Fixture and device
// journals cannot be interchanged. Refuse missing original terrain.
export async function replayBoundRoutePreview({reservation=null,journal,terrain=null,terrainRow=null,explicit=false,lookaheadM=PREVIEW_STUDY.lookaheadM,personalEvidence=null,signal}={}){
 ck(explicit===true&&journal?.rows&&journal.rows.length<=P.maxSamples+1000,'REPLAY-CONSENTEMENT-OU-BUDGET');ck(!signal?.aborted,'INTERRUPTED');
 const saved=await verifyJournal(journal.header,journal.rows);ck(saved.header.status==='STOPPED','REPLAY-STOP-REQUIRED');
 if(!reservation){ck(terrain===null&&terrainRow===null&&personalEvidence===null,'UNBOUND-EVIDENCE');return {status:'NO-BOUND-ROUTE',mode:null,sourceHead:saved.header.head,routeRequiredForPreview:true,sampleCount:saved.rows.filter(r=>r.event.kind==='SAMPLE').length,...flags()}}
 // Detach originals against mutation during asynchronous verification.
 const r=structuredClone(reservation);let v,t=terrain;
 if(saved.header.provenance==='DEVICE'){
  ck(r.schema==='CCAI-route-device-reservation-v1'&&terrain===null,'DEVICE-RESERVATION-REQUIRED');
  const opened=r.binding?.terrainKey===null?null:await inspectTerrainRow(r.binding.terrainKey,terrainRow,{signal});
  ck((opened===null)===(terrainRow===null),'EXACT-TERRAIN-REQUIRED');t=opened?.terrain??null;
  v=await verifyDeviceReservation(r,{explicit:true,terrainSource:opened?{key:r.binding.terrainKey,terrain:t}:null,signal});
 }else{
  ck(!Object.hasOwn(r,'schema')&&terrainRow===null&&(!terrain||isPreparedGeoTiff(terrain)),'FIXTURE-RESERVATION-REQUIRED');
  v=await verifyReservation(r,{explicit:true,terrain,explicitTerrain:!!terrain,signal});
 }
 ck(v.selectionReplayed===true&&v.binding.activityId===saved.header.id&&v.binding.startAt===saved.header.startAt&&v.binding.expectedStartDigest===saved.rows[0].digest,'ROUTE-START-OR-PROFILE-CONFLICT');
 ck(['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX'].includes(v.mode),'MODE-NOT-SUPPORTED');
 const a=r.artifacts.find(x=>x.id===v.selectedId);ck(a,'ROUTE-SELECTION');
 // The exact reopened R32 decision selects the source. Never silently
 // substitute a partial MNT for a complete GPX merely because it was supplied.
 const planned=v.plannedProfile?.source;
 ck(['LOCAL-GEOTIFF-MNT-CANDIDATE','GPX-ORIGINAL','NONE'].includes(planned),'REPLAY-PROFILE-SOURCE');
 const selectedTerrain=planned==='LOCAL-GEOTIFF-MNT-CANDIDATE'?t:null;
 ck(planned!=='LOCAL-GEOTIFF-MNT-CANDIDATE'||selectedTerrain!==null,'REPLAY-TERRAIN-REQUIRED');
 const opt={explicit:true,mode:v.mode,routeId:v.selectedId,revision:v.binding.contextDigest,terrain:selectedTerrain,explicitTerrain:!!selectedTerrain,signal};
 const profile=await prepareRoutePreview(a.source==='generated'?{...opt,generated:a.record.trace}:{...opt,gpxBytes:a.bytes,itemIndex:a.itemIndex});
 const expectedSource=planned==='LOCAL-GEOTIFF-MNT-CANDIDATE'?'MNT-CANDIDATE':planned==='GPX-ORIGINAL'?'GPX-DECLARED':'NO-ALTITUDE';
 ck(profile.source===expectedSource&&finite(v.plannedProfile.distanceM)&&Math.abs(v.plannedProfile.distanceM-profile.distanceM)<.01,'REPLAY-PROFILE-AXIS');
 const identity=r.body.descriptors.find(x=>x.id===a.id).identity;
 ck(a.source==='generated'?profile.identity===identity.generatedDigest:profile.identity===identity.originalSha256&&profile.itemIndex===identity.itemIndex,'ROUTE-IDENTITY');
 let personalMask=null;
 if(personalEvidence!==null){
  ck(personalEvidence.explicit===true&&typeof personalEvidence.study?.corroborateProfile==='function','PERSONAL-EVIDENCE-CONSENTEMENT');
  personalMask=personalEvidence.study.corroborateProfile(profile,{explicit:true,evaluation:personalEvidence.evaluation,signal});
  // Confirm that the object is the locally issued, current identity token.
  previewWithPersonalEvidence(profile,null,personalMask,{lookaheadM});
 }
 ck(!signal?.aborted,'INTERRUPTED');
 return {status:'BOUND-REPLAY-DESCRIPTIVE',mode:v.mode,profileSource:profile.source,sourceHead:saved.header.head,routeContextDigest:v.binding.contextDigest,selectionReplayed:true,provenance:saved.header.provenance,lookaheadM,personalEvidenceApplied:personalMask!==null,personalEvidenceMetres:personalMask?.metresByReason??null,...summarize(profile,saved.rows,{explicit:true,lookaheadM,personalMask,signal}),...flags()};
}

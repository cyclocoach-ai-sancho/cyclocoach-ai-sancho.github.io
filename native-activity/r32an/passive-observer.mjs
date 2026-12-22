// No hardware, storage, voice or route writer. Only durable SAMPLE events.
// A trace without an exactly matched verified R29A5 map never implies road data.
import {buildTrace,createObserver} from '../../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {prepareJunctions,createNavigationAudit,safeNavigationAudit} from '../../coach-route-forecast/session/r32n/junction-audit.mjs';
import {prepareAltitudeProfile,createAscentObservation,safeAltitudeAudit} from '../../coach-route-forecast/session/r32o/altitude-profile.mjs';
import {createCourse,createViewport,queryGrid} from '../../coach-route-forecast/session/r32l/camera.mjs';
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {normalize} from '../../coach-route-forecast/session/package-r29-multi-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const flags=()=>({navigationAuthorized:false,activationAuthorized:false,gradeQualified:false,cadenceTarget:null,voiceAllowed:false});
export function exactTrace(a,b){try{return JSON.stringify(normalize(a))===JSON.stringify(normalize(b))}catch{return false}}
// Never use a heading from another fix or sample; only the ephemeral sidecar
// accompanying the exact durable observation. No route bearing or compass.
export function nativeHeadingForSample(event,course){
 const g=event?.gps;if(g?.status!=='OBSERVED'||!course||course.sampleAt!==event.at||course.timestamp!==g.timestamp||course.lat!==g.lat||course.lon!==g.lon||course.accuracyM!==g.accuracyM||course.speedMps!==g.speedMps||!finite(course.heading)||course.heading<0||course.heading>=360)return null;
 return course.heading
}
const emptyIndex=()=>({graph:{routingAuthorized:false,routeGuidanceActive:false},xy:new Map(),adj:new Map(),grid:new Map(),edges:[]});
export function createPassiveObserver({item=null,source=null,prepared=null,contextDigest=null}={}){
 let trace=null,observer=null,ascent=null,junctions=null,altitude=null,mapIndex=null;
 let routeStatus=item?'TRACE-NON-OBSERVABLE':'SANS-PARCOURS';
 if(item)try{
  const verified=prepared?.verified===true&&prepared.sourceRevision==='R29A5'&&prepared.navigationAuthorized===false&&prepared.index?.graph?.routingAuthorized===false&&prepared.index.graph.routeGuidanceActive===false&&exactTrace(item,prepared.trace);
  const localTrace=buildTrace(item),index=verified?prepared.index:emptyIndex(),localObserver=createObserver(item,index),localAltitude=prepareAltitudeProfile(item,localTrace,source);
  const localJunctions=verified?prepareJunctions(localTrace,index):null;
  trace=localTrace;observer=localObserver;altitude=localAltitude;junctions=localJunctions;mapIndex=verified?index:null;routeStatus=verified?'CARTE-PREPAREE-EXACTE':'TRACE-SEULE'
 }catch{/* GPX may be valid but beyond this observer's coverage; never stop recording. */}
 const course=createCourse();
 let navigation=null,started=false,stopped=false,lastTimestamp=null,lastSampleAt=null,lastSeq=null,lastPoint=null,lastCourse=null,projection=null,ascentFrame=null,activityId=null,reason='EN-ATTENTE';
 let usable=0,repeated=0,unusable=0,breaks=0;
 function invalidate(at,why){observer?.resetFix();navigation?.invalidate(at,'GPS-INDISPONIBLE');ascent?.invalidate(at);course.invalidate();lastSampleAt=null;lastPoint=lastCourse=projection=ascentFrame=null;reason=why;breaks++}
 function start(header,binding){
  ck(!started&&header?.status==='RECORDING','OBSERVATION-START');
  // The chosen route must be exactly the reservation validated by START.
  if((binding?.contextDigest??null)!==contextDigest){trace=observer=altitude=junctions=mapIndex=null;routeStatus='CONTEXTE-DIFFERENT'}
  activityId=header.id;lastSeq=header.count;started=true;reason='GPS-EN-ATTENTE';
  navigation=junctions?createNavigationAudit(junctions,header.startAt):null;ascent=altitude?createAscentObservation(altitude,header.startAt):null;
 }
 function recover(header){
  ck(!started&&header?.id,'OBSERVATION-RECUPERATION');
  trace=observer=altitude=junctions=mapIndex=null;routeStatus='REPRISE-TRACE-NON-RECHARGEE';activityId=header.id;lastSeq=header.count;started=true;reason='REPRISE-EXPLICITE';
 }
 function accept(event,header,sidecar=null){
  if(!started||stopped||header?.id!==activityId)return;
  if(header.count!==lastSeq+1){lastSeq=header.count;invalidate(event.at,'JOURNAL-DISCONTINU');return}
  lastSeq=header.count;
  if(event.kind!=='SAMPLE'){invalidate(event.at,event.kind);if(event.kind==='STOP'){stopped=true;navigation?.end();ascent?.end()}return}
  const g=event.gps;
  if(g?.status!=='OBSERVED'||!finite(g.accuracyM)||g.accuracyM<=0||g.accuracyM>12||event.at-g.timestamp>=4000){unusable++;invalidate(event.at,'GPS-NON-OBSERVE');return}
  if(lastTimestamp!==null&&g.timestamp<=lastTimestamp){if(g.timestamp===lastTimestamp){repeated++;if(reason!=='GPS-OBSERVE')return;return}unusable++;invalidate(event.at,'GPS-DISCONTINU');return}
  if(lastSampleAt!==null&&(event.at-lastSampleAt>=4000||g.timestamp-lastTimestamp>=4000))invalidate(event.at,'GPS-DISCONTINU');
  const raw={lat:g.lat,lon:g.lon,accuracy:g.accuracyM,timestamp:g.timestamp,speed:g.speedMps,heading:nativeHeadingForSample(event,sidecar)};
  try{lastPoint=forward(raw.lat,raw.lon)}catch{unusable++;invalidate(event.at,'GPS-HORS-ZONE');return}
  lastTimestamp=g.timestamp;lastSampleAt=event.at;usable++;reason='GPS-OBSERVE';
  lastCourse=course.update(raw,event.at);
  projection=observer?observer.observe(raw,event.at):null;navigation?.observe(projection,event.at,g.accuracyM);ascentFrame=ascent?.observe(projection,event.at,g.accuracyM)??null;
 }
 function summary(){
  const view=reason==='GPS-OBSERVE'&&['SUR-TRACE','ARRIVEE-CANDIDATE'].includes(projection?.mode);
  return {routeStatus,reason,usable,repeated,unusable,breaks,mode:projection?.mode??null,progressM:view?Math.round(projection.progressM):null,projectionRemainingM:view?Math.round(projection.remainingM):null,ascentMode:ascentFrame?.mode??null,projectedAscentRemainingM:ascentFrame?.mode==='ascent'?Math.round(ascentFrame.remainingM):null,courseSource:lastCourse?.source??null,course:course.summary(),junctions:navigation?safeNavigationAudit(navigation.summary()):null,altitude:ascent?safeAltitudeAudit(ascent.summary()):null,physicalScreenObserved:false,...flags()}
 }
 // Canvas frame data only; no coordinate publication, future target or routing.
 function frame(width,height,viewWidth=600){
  if(!lastPoint||reason!=='GPS-OBSERVE')return null;
  const camera=createViewport({width,height,viewWidth,course:lastCourse,center:lastPoint}),segments=trace?queryGrid(trace.grid,50,lastPoint,camera.radius+60,s=>s.i):[];
  const roads=mapIndex?queryGrid(mapIndex.grid,25,lastPoint,camera.radius+50,e=>e.physical):[];
  if(segments===null||roads===null)return null;
  return {trace:segments.map(s=>[camera.project(s.a),camera.project(s.b)]),roads:roads.map(s=>[camera.project(s.a),camera.project(s.b)]),point:camera.anchor,orientation:camera.orientation,relativeArrow:camera.relativeArrow,courseSource:camera.courseSource,roadMap:!!mapIndex}
 }
 function previewFrame(width,height,viewWidth=600,overview=false){
  if(!trace?.segments.length)return null;
  if(!overview){
   const center=trace.segments[0].a,camera=createViewport({width,height,viewWidth,course:null,center}),segments=queryGrid(trace.grid,50,center,camera.radius+60,s=>s.i),roads=mapIndex?queryGrid(mapIndex.grid,25,center,camera.radius+50,e=>e.physical):[];
   if(segments===null||roads===null)return null;
   return {trace:segments.map(s=>[camera.project(s.a),camera.project(s.b)]),roads:roads.map(s=>[camera.project(s.a),camera.project(s.b)]),point:null,orientation:'NORD-CARTE',roadMap:!!mapIndex,preview:true}
  }
  // Whole trace only, no partial road background. Bounded by display budget.
  if(trace.segments.length>20000)return null;
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(const s of trace.segments)for(const [x,y] of [s.a,s.b]){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
  const scale=Math.min((width-20)/Math.max(xmax-xmin,1),(height-20)/Math.max(ymax-ymin,1)),project=([x,y])=>[width/2+(x-(xmin+xmax)/2)*scale,height/2-(y-(ymin+ymax)/2)*scale];
  return {trace:trace.segments.map(s=>[project(s.a),project(s.b)]),roads:[],point:null,orientation:'NORD-CARTE',roadMap:false,preview:true,overview:true}
 }
 function stopView(at,why='NON-OBSERVE'){invalidate(at,why)}
 return {start,recover,accept,summary,frame,previewFrame,stopView,...flags()}
}

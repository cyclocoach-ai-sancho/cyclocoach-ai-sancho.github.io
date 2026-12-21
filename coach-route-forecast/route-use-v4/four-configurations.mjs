// One read-only entry point for the four configurations. Imported GPX
// identities are bound to an explicit item of exact original bytes;
// generated input is a detached route candidate, not a road-safe route.
import {parseGPX,MAX_BYTES} from '../../coach-route-weather/legacy/gpx.mjs';
import {reviewRouteUseV4,reviewCombinedTrainingV4,analyzeRouteAltitudeV4} from './route-altimetry.mjs';
import {isPreparedGeoTiff} from './geotiff.mjs';
import {analyzeNativeAltitude} from '../../native-activity/r32v/altitude-native.mjs';
import {analyzeSavedCoachReport} from '../../native-activity/r32w/report.mjs';
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},validId=x=>typeof x==='string'&&x.length>0&&x.length<=100,finite=Number.isFinite;
const bound=new WeakMap(),flags=()=>({gradeQualified:false,roadElevationProven:false,trainingValidated:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null,originalModified:false});
const active=s=>ck(!s?.aborted,'INTERROMPU'),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
function remember(ref,item){const publicRef=Object.freeze({...ref,...flags()});bound.set(publicRef,structuredClone(item));return publicRef}
export async function prepareImportedRoute(bytes,{explicit=false,id,itemIndex=null,signal}={}){
 ck(explicit===true&&validId(id)&&bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=MAX_BYTES,'GPX-CONSENTEMENT');active(signal);
 const raw=new Uint8Array(bytes),parsed=parseGPX(raw),originalSha256=await sha(raw);active(signal);
 if(itemIndex===null&&parsed.items.length!==1)return {status:'ITEM-SELECTION-REQUIRED',originalSha256,choices:parsed.items.map((x,index)=>({index,name:x.name,type:x.type,points:x.segments.reduce((n,s)=>n+s.length,0)})),...flags()};
 const ix=itemIndex??0;ck(Number.isSafeInteger(ix)&&ix>=0&&ix<parsed.items.length,'GPX-ITEM');
 return remember({status:'PREPARED',id,source:'imported',originalSha256,itemIndex:ix,generatedDigest:null},parsed.items[ix])
}
export async function prepareGeneratedRoute(item,{explicit=false,id,signal}={}){
 ck(explicit===true&&validId(id)&&['trace','itineraire'].includes(item?.type)&&Array.isArray(item.segments)&&item.segments.length>0&&item.segments.length<=100000,'TRACE');active(signal);
 let n=0;const copy={type:item.type,segments:item.segments.map(s=>{ck(Array.isArray(s),'TRACE');n+=s.length;ck(n<=100000,'BUDGET-POINTS');return s.map(p=>{ck(finite(p?.lat)&&finite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180,'COORDONNEE');return {lat:p.lat,lon:p.lon,ele:null}})})};
 const digest=await digestText(JSON.stringify(copy));active(signal);return remember({status:'PREPARED',id,source:'generated',originalSha256:null,itemIndex:null,generatedDigest:digest},copy)
}
function routes(mode,{candidates=[],workout=null,terrain=null,explicitTerrain=false,signal}={}){
 ck(Array.isArray(candidates)&&candidates.length>=1&&candidates.length<=12,'CANDIDATES');const map=new Map(),inputs=candidates.map(c=>{active(signal);ck(bound.has(c)&&!map.has(c.id),'PARCOURS-NON-PREPARE');map.set(c.id,c);return {id:c.id,source:c.source,item:bound.get(c)}});
 const options={candidates:inputs,workout,terrain,explicitTerrain,signal},r=mode==='TRAINING-COMBINED-REVIEW'?reviewCombinedTrainingV4(options):reviewRouteUseV4(mode,options);
 return {...r,rows:r.rows.map(x=>{const c=map.get(x.id);return {...x,routeIdentity:{originalSha256:c.originalSha256,itemIndex:c.itemIndex,generatedDigest:c.generatedDigest}}}),sourceRoutePreserved:true,actualActivityCreated:false,...flags()}
}
export async function reviewFourConfigurations(mode,{explicit=false,candidates=[],workout=null,terrain=null,explicitTerrain=false,store=null,activityId=null,signal}={}){
 ck(explicit===true&&['TRAINING-GENERATED','TRAINING-IMPORTED','TRAINING-COMBINED-REVIEW','FREE-GPX','FREE-GPS'].includes(mode),'MODE-OU-CONSENTEMENT');active(signal);
 ck(!terrain||explicitTerrain===true&&isPreparedGeoTiff(terrain),'MNT-CONSENTEMENT');
 if(mode!=='FREE-GPS'){ck(store===null&&activityId===null,'PARCOURS-PAS-ACTIVITE');return routes(mode,{candidates,workout,terrain,explicitTerrain,signal})}
 ck(Array.isArray(candidates)&&candidates.length===0&&workout===null,'SORTIE-LIBRE-SANS-PARCOURS');
 if(store===null&&activityId===null)return {mode,status:'ACTIVITY-RECORDING-REQUIRED',routeRequired:false,trainingAssessment:'NOT-APPLICABLE',actualActivityCreated:false,report:null,...flags()};
 ck(typeof store?.read==='function'&&validId(activityId),'ACTIVITY-ABSENT');
 const saved=await store.read(activityId);ck(saved?.verified===true&&saved.header?.id===activityId&&saved.header.status==='STOPPED','ACTIVITY-NOT-SAVED');active(signal);
 const {rollingGeometry,...native}=await analyzeNativeAltitude(saved.header,saved.rows,{signal,includeRollingGeometry:!!terrain});let ground=null;
 if(terrain&&rollingGeometry?.segments.length){const p=analyzeRouteAltitudeV4(rollingGeometry,{source:'generated',terrain,explicitTerrain,signal});ground={profile:p.profile,original:p.original,localTerrain:p.localTerrain,localTerrainUsed:p.localTerrainUsed,independentDistanceBasis:true,recordedGeometryOnly:true,mergedWithGpsAltitude:false,totalRideAscentM:null,totalRideDescentM:null}}
 // No replacement of a persisted FIT-enriched R32Y report. The optional
 // preview is bound to the exact STOP snapshot and contains no FIT/history.
 const report=await analyzeSavedCoachReport({read:async id=>{ck(id===activityId,'ACTIVITY-ABSENT');return saved}},activityId,{explicit:true,signal});
 ck(report.sourceHead===native.sourceHead,'ACTIVITY-HEAD');active(signal);
 return {mode,status:'SAVED-ACTIVITY-DESCRIPTIVE-REVIEW',routeRequired:false,trainingAssessment:'NOT-APPLICABLE',activityId,sourceHead:native.sourceHead,native,localTerrainProfile:ground,report,reportPreviewOnly:true,reportStored:false,existingReportReplaced:false,actualActivityCreated:false,...flags()}
}

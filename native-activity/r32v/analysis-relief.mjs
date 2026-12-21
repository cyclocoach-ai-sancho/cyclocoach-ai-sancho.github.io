// Additive, read-only analysis of a saved activity. No replacement of the
// existing R32R initial analysis or V4 backup's stored analysis schema.
import {analyzeNativeAltitude} from './altitude-native.mjs';
import {analyzeRouteAltitudeV3} from '../../coach-route-forecast/route-use-v3/route-altimetry.mjs';
export async function analyzeSavedNativeRelief(store,id,{explicit=false,terrain=null,explicitTerrain=false,signal}={}){
 if(explicit!==true||typeof store?.read!=='function')throw Error('CONSENTEMENT');
 if(terrain&&explicitTerrain!==true)throw Error('TERRAIN-CONSENTEMENT');
 const saved=await store.read(id);if(saved?.verified!==true||saved.header?.id!==id||saved.header.status!=='STOPPED')throw Error('ACTIVITY-NOT-SAVED');
 const {rollingGeometry,...native}=await analyzeNativeAltitude(saved.header,saved.rows,{signal,includeRollingGeometry:!!terrain});
 // Terrain data for recorded positions can help when phone altitude is
 // missing. It is an independent descriptive profile, not a merge, not a
 // reclassification of measured sensor behaviour and not a total ride.
 let local=null;
 if(terrain&&rollingGeometry?.segments.length){const p=analyzeRouteAltitudeV3(rollingGeometry,{source:'generated',terrain,explicitTerrain,signal});local={profile:p.profile,original:p.original,localTerrain:p.localTerrain,localTerrainUsed:p.localTerrainUsed,independentDistanceBasis:true,recordedGeometryOnly:true,mergedWithGpsAltitude:false,totalRideAscentM:null,totalRideDescentM:null}}
 return {schema:'CCAI-saved-native-relief-v1',id:native.id,sourceHead:native.sourceHead,native,localTerrainProfile:local,initialAnalysisRetained:true,analysisStored:false,analysisComplete:false,trainingAssessment:'NOT-APPLICABLE',gradeQualified:false,activationAuthorized:false,navigationAuthorized:false,cadenceTarget:null}
}

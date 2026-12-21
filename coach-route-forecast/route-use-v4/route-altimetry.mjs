// R32Z: GPX original and optional local binary GeoTIFF candidate are separate
// profiles. Existing route-use-v2 selection criteria are reused unchanged.
import {parseGPX,MAX_BYTES} from '../../coach-route-weather/legacy/gpx.mjs';
import {summarizeRouteProfile} from '../route-use-v2/profile.mjs';
import {reviewRouteUse,reviewCombinedTraining} from '../route-use-v2/use.mjs';
import {isPreparedGeoTiff,TIFF_RULES} from './geotiff.mjs';
import {buildGeoTiffOverlay} from './geotiff-overlay.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const flags=()=>({originalModified:false,externalElevationDownloadAvailable:false,roadElevationProven:false,gradeQualified:false,trainingValidated:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const info=local=>local?{status:local.status,sourceId:local.sourceId??null,crsEvidence:local.crsEvidence??null,verticalDatumVerified:false,revision:local.revision??null,verticalDatum:local.verticalDatum??null,manifestSha:local.manifestSha??null,knownPoints:local.knownPoints,points:local.points,densePoints:local.densePoints??null,denseKnownPoints:local.denseKnownPoints??null,samples:local.samples,coverageChecks:local.coverageChecks??0,gridCellCoverageChecked:local.gridCellCoverageChecked===true,maskedEdges:local.maskedEdges,conflicts:local.conflicts,outsidePoints:local.outsidePoints,sampledContinuityOnly:true}:null;
function prepareProfile(item,{source,overlay=null,explicitOverlay=false,terrain=null,explicitTerrain=false,signal,maxCoverageChecks=TIFF_RULES.maxCoverageChecks}={}){
 const original=summarizeRouteProfile(item,{source}),previous=overlay?summarizeRouteProfile(item,{source,overlay,explicitOverlay}):original;
 let local=null,selected=previous,used=false,chosenOverlay=overlay,chosenItem=item,chosenExplicit=explicitOverlay,alternative=null;
 if(terrain&&(explicitTerrain!==true||!isPreparedGeoTiff(terrain)))throw Error('TERRAIN-CONSENTEMENT');
 if(terrain&&previous.status!=='TRACE-REVIEW'&&previous.altitudeCoverage<1-1e-8){
  local=buildGeoTiffOverlay(terrain,item,{explicit:true,signal,maxCoverageChecks});
  if(local.overlay){
   alternative=summarizeRouteProfile(local.denseItem,{source,overlay:local.denseOverlay,explicitOverlay:true});
   // Full alternatives only; never splice unlike vertical references. Retain
   // any existing original or explicit supplement unless coverage improves.
   if(alternative.overlayStatus==='USED'&&(!original.geometryReview||alternative.geometryReview)&&alternative.altitudeCoverage>previous.altitudeCoverage+1e-8){
    selected={...alternative,source:'LOCAL-GEOTIFF-MNT-CANDIDATE'};chosenItem=local.denseItem;chosenOverlay=local.denseOverlay;chosenExplicit=true;used=true
   }
  }
 }
 return {original,previous,profile:selected,alternative:alternative?.overlayStatus==='USED'?{...alternative,source:'LOCAL-GEOTIFF-MNT-CANDIDATE'}:null,localTerrain:info(local),localTerrainUsed:used,chosenItem,chosenOverlay,chosenExplicit,...flags()}
}
export function analyzeRouteAltitudeV4(item,options={}){
 const {chosenItem,chosenOverlay,chosenExplicit,...result}=prepareProfile(item,options);return result
}
export async function analyzeImportedGPXV4(bytes,{explicit=false,itemIndex=null,terrain=null,explicitTerrain=false,signal}={}){
 ck(explicit===true&&bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=MAX_BYTES,'GPX-CONSENTEMENT');ck(!signal?.aborted,'INTERROMPU');
 // Clone once to bind both parse and identity to the exact original bytes.
 const raw=bytes.slice(),parsed=parseGPX(raw),sha=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
 const originalSha256=Array.from(sha,n=>n.toString(16).padStart(2,'0')).join('');ck(!signal?.aborted,'INTERROMPU');
 if(itemIndex===null&&parsed.items.length!==1)return {schema:'CCAI-gpx-altimetry-v4',status:'ITEM-SELECTION-REQUIRED',originalSha256,choices:parsed.items.map((x,index)=>({index,name:x.name,type:x.type,points:x.segments.reduce((n,s)=>n+s.length,0)})),...flags()};
 const index=itemIndex??0;ck(Number.isSafeInteger(index)&&index>=0&&index<parsed.items.length,'GPX-ITEM');
 const result=analyzeRouteAltitudeV4(parsed.items[index],{source:'imported',terrain,explicitTerrain,signal});
 return {schema:'CCAI-gpx-altimetry-v4',status:result.profile.status,originalSha256,itemIndex:index,totalFilePoints:parsed.pointCount,...result,...flags()}
}
function use(mode,options,combined){
 const {candidates=[],workout=null,terrain=null,explicitTerrain=false,signal}=options;
 ck(Array.isArray(candidates)&&candidates.length<=12,'CANDIDATES');let count=0,workingPoints=0,coverageChecks=0;
 const details=new Map(),enhanced=candidates.map(c=>{
  ck(!signal?.aborted,'INTERROMPU');
  // Same aggregate original + possible overlay budget as R32O2; never
  // consume unlimited user input or pretend a pilot limit is a km cap.
  count+=(Array.isArray(c.item?.segments)?c.item.segments:[]).reduce((n,s)=>n+(Array.isArray(s)?s.length:0),0);ck(count<=200000,'BUDGET');
  const p=prepareProfile(c.item,{source:c.source,overlay:c.overlay,explicitOverlay:c.explicitOverlay,terrain,explicitTerrain,signal,maxCoverageChecks:TIFF_RULES.maxCoverageChecks-coverageChecks});details.set(c.id,p);coverageChecks+=p.localTerrain?.coverageChecks??0;
  workingPoints+=[p.chosenItem,p.chosenOverlay].reduce((n,i)=>n+(Array.isArray(i?.segments)?i.segments.reduce((a,s)=>a+(Array.isArray(s)?s.length:0),0):0),0);ck(workingPoints<=200000,'BUDGET');
  return {...c,item:p.chosenItem,overlay:p.chosenOverlay,explicitOverlay:p.chosenExplicit}
 });
 const r=combined?reviewCombinedTraining({candidates:enhanced,workout}):reviewRouteUse(mode,{candidates:enhanced,workout});
 return {...r,rows:r.rows.map(row=>{const p=details.get(row.id);return {...row,profile:p.localTerrainUsed?{...row.profile,source:'LOCAL-GEOTIFF-MNT-CANDIDATE'}:row.profile,originalProfile:p.original,localTerrain:p.localTerrain,localTerrainUsed:p.localTerrainUsed}}),...flags()}
}
export const reviewRouteUseV4=(mode,options={})=>use(mode,options,false);
export const reviewCombinedTrainingV4=(options={})=>use('TRAINING-COMBINED-REVIEW',options,true);

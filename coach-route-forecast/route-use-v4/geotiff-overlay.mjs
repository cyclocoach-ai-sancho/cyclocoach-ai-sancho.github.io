// Separate R32Z overlay on binary GeoTIFF candidates. Reuses the R32V
// sampling limits and conservative mask semantics without modifying that bank.
import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {GRID_RULES} from '../route-use-v3/terrain-grid.mjs';
import {isPreparedGeoTiff,sampleGeoTiffXY,checkGeoTiffSegment,TIFF_RULES} from './geotiff.mjs';
const Q=GRID_RULES,ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const flags=()=>({sourceAuthenticityProven:false,verticalDatumVerified:false,roadElevationProven:false,gradeQualified:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
export function buildGeoTiffOverlay(prepared,item,{explicit=false,signal,maxCoverageChecks=TIFF_RULES.maxCoverageChecks}={}){
 ck(explicit===true&&isPreparedGeoTiff(prepared)&&Number.isSafeInteger(maxCoverageChecks)&&maxCoverageChecks>=0&&maxCoverageChecks<=TIFF_RULES.maxCoverageChecks,'MNT-CONSENTEMENT');ck(['trace','itineraire'].includes(item?.type)&&Array.isArray(item.segments)&&item.segments.length>0&&item.segments.length<=Q.maxPoints,'TRACE');
 const active=()=>ck(!signal?.aborted,'INTERROMPU');let count=0,samples=0,coverageChecks=0,knownPoints=0,maskedEdges=0,conflicts=0,outsidePoints=0,densePoints=0,denseKnownPoints=0;
 const read=(x,y)=>{active();ck(++samples<=Q.maxSamples,'TERRAIN-SAMPLE-BUDGET');const z=sampleGeoTiffXY(prepared,x,y);if(z.status==='CONFLICT')conflicts++;return z.altitudeM};
 try{
  const denseSegments=[];const segments=item.segments.map(seg=>{
   ck(Array.isArray(seg),'TRACE');count+=seg.length;ck(count<=Q.maxPoints,'TERRAIN-POINT-BUDGET');
   const xy=seg.map(p=>{ck(finite(p?.lat)&&finite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180,'COORDONNEE');try{return forward(p.lat,p.lon)}catch{outsidePoints++;return null}});
   const heights=xy.map(p=>p?read(p[0],p[1]):null),masked=new Set(),interiors=new Map();
   for(let i=1;i<seg.length;i++){
    active();const a=xy[i-1],b=xy[i];let usable=!!a&&!!b&&heights[i-1]!==null&&heights[i]!==null;
    const d=a&&b?Math.hypot(b[0]-a[0],b[1]-a[1]):Infinity;
    if(d>Q.maxEdgeM)usable=false;
    // Check ALL interior positions at <= 5 m. No interpolation over masked
    // terrain gaps merely because both original vertices were covered.
    if(usable&&d>0){const checked=checkGeoTiffSegment(prepared,a[0],a[1],b[0],b[1],{explicit:true,signal,maxChecks:maxCoverageChecks-coverageChecks});coverageChecks+=checked.checks;
     if(checked.status==='BUDGET-REVIEW')throw Error('MNT-COVERAGE-BUDGET');if(checked.status==='CONFLICT')conflicts++;if(checked.status!=='CANDIDATE')usable=false}
    if(usable&&d>0){const n=Math.ceil(d/Q.stepM);let prev=heights[i-1];const inside=[];
     for(let j=1;j<=n;j++){const x=a[0]+(b[0]-a[0])*j/n,y=a[1]+(b[1]-a[1])*j/n,v=j===n?heights[i]:read(x,y);
      if(v===null||Math.abs(100*(v-prev)/(d/n))>35){usable=false;break}
      if(j<n){let ll;try{ll=inverse(x,y)}catch{usable=false;break}inside.push({...ll,ele:v})}prev=v
     }
     if(usable)interiors.set(i,inside)
    }
    if(!usable){masked.add(i-1);masked.add(i);maskedEdges++}
   }
   const original=seg.map((p,i)=>{const ele=masked.has(i)?null:heights[i];if(ele!==null)knownPoints++;return {lat:p.lat,lon:p.lon,ele}});
   const dense=[];for(let i=0;i<original.length;i++){if(i>0&&interiors.has(i)){for(const p of interiors.get(i)){dense.push(p);ck(++densePoints<=Q.maxPoints,'TERRAIN-DENSE-POINT-BUDGET')}}dense.push(original[i]);ck(++densePoints<=Q.maxPoints,'TERRAIN-DENSE-POINT-BUDGET')}
   denseKnownPoints+=dense.filter(p=>p.ele!==null).length;denseSegments.push(dense);return original
  });
  active();return {status:denseKnownPoints?'TERRAIN-CANDIDATE':'TERRAIN-ABSENT',overlay:{type:item.type,segments},denseOverlay:{type:item.type,segments:denseSegments},denseItem:{type:item.type,segments:denseSegments.map(s=>s.map(p=>({lat:p.lat,lon:p.lon,ele:null})))},sourceId:prepared.sourceId,revision:prepared.revision,crsEvidence:prepared.crsEvidence,verticalDatum:prepared.verticalDatum,manifestSha:prepared.manifestSha,knownPoints,points:count,densePoints,denseKnownPoints,samples,coverageChecks,maskedEdges,conflicts,outsidePoints,originalModified:false,sampledContinuityOnly:true,gridCellCoverageChecked:true,...flags()}
 }catch(e){if(!/BUDGET/.test(e.message))throw e;return {status:'MNT-BUDGET-REVIEW',overlay:null,knownPoints:0,points:count,samples,coverageChecks,maskedEdges,conflicts,outsidePoints,originalModified:false,...flags()}}
}

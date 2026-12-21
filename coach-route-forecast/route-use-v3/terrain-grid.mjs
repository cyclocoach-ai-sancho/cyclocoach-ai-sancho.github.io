// R32V: prepared LOCAL candidate terrain grids, not road-surface qualification.
// Exact bytes pinned by an external manifest digest. No request or source lookup.
import {forward,inverse,validXY} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {digestText,canonicalV4} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
export const GRID_RULES=Object.freeze({maxTiles:32,maxCells:1000000,maxBytes:24*1024*1024,maxSamples:250000,maxPoints:100000,maxEdgeM:250,stepM:5});
const Q=GRID_RULES,ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=160;
const zOK=z=>finite(z)&&z>=-500&&z<=9000,keys=(o,a)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===a.length&&a.every(k=>Object.hasOwn(o,k)),size=s=>new TextEncoder().encode(s).length;
const catalogues=new WeakMap(),flags=()=>({sourceAuthenticityProven:false,roadElevationProven:false,gradeQualified:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const descriptorKeys=['sourceId','revision','horizontalCrs','verticalDatum'],descriptor=x=>descriptorKeys.map(k=>x[k]);
function validateDescriptor(d){ck(descriptorKeys.every(k=>token(d[k]))&&d.horizontalCrs==='EPSG:2154'&&!/^(unknown|unspecified|inconnu|none)$/i.test(d.verticalDatum),'TERRAIN-DATUM-OU-SOURCE')}
function tileShape(t){
 ck(keys(t,['schema','id',...descriptorKeys,'x0','y0','cellM','width','height','values'])&&t.schema==='CCAI-terrain-grid-v1'&&token(t.id),'TERRAIN-TILE');validateDescriptor(t);
 ck(finite(t.cellM)&&t.cellM>=1&&t.cellM<=100&&Number.isSafeInteger(t.width)&&Number.isSafeInteger(t.height)&&t.width>=2&&t.height>=2&&Number.isSafeInteger(t.width*t.height)&&t.width*t.height<=Q.maxCells&&validXY(t.x0,t.y0)&&validXY(t.x0+(t.width-1)*t.cellM,t.y0+(t.height-1)*t.cellM),'TERRAIN-GEOMETRIE');
 ck(Array.isArray(t.values)&&t.values.length===t.width*t.height&&t.values.every(z=>z===null||zOK(z)),'TERRAIN-VALEURS');return t
}
export async function prepareTerrainGrid(manifestRaw,tileProvider,{explicit=false,expectedManifestSha,signal}={}){
 const active=()=>ck(!signal?.aborted,'INTERROMPU');ck(explicit===true&&typeof manifestRaw==='string'&&typeof tileProvider==='function'&&hex(expectedManifestSha),'TERRAIN-CONSENTEMENT');active();
 ck(manifestRaw.length<=Q.maxBytes&&size(manifestRaw)<=Q.maxBytes&&await digestText(manifestRaw)===expectedManifestSha,'TERRAIN-MANIFESTE-EMPREINTE');const m=JSON.parse(manifestRaw);
 ck(keys(m,['schema',...descriptorKeys,'tiles'])&&m.schema==='CCAI-terrain-grid-set-v1'&&Array.isArray(m.tiles)&&m.tiles.length>0&&m.tiles.length<=Q.maxTiles,'TERRAIN-MANIFESTE');validateDescriptor(m);
 const seen=new Set(),tiles=[];let cells=0,bytes=size(manifestRaw);
 for(const e of m.tiles){
  active();ck(keys(e,['id','sha256'])&&token(e.id)&&hex(e.sha256)&&!seen.has(e.id),'TERRAIN-ENTREE');seen.add(e.id);
  const raw=await tileProvider(e.id);active();ck(typeof raw==='string'&&raw.length<=Q.maxBytes,'TERRAIN-TILE-BUDGET');bytes+=size(raw);ck(bytes<=Q.maxBytes&&await digestText(raw)===e.sha256,'TERRAIN-TILE-EMPREINTE');const t=tileShape(JSON.parse(raw));ck(t.id===e.id&&canonicalV4(descriptor(t))===canonicalV4(descriptor(m)),'TERRAIN-REVISION-MIXTE');cells+=t.width*t.height;ck(cells<=Q.maxCells,'TERRAIN-CELL-BUDGET');tiles.push(t)
 }
 active();const prepared=Object.freeze({schema:'CCAI-prepared-terrain-grid-v1',sourceId:m.sourceId,revision:m.revision,horizontalCrs:m.horizontalCrs,verticalDatum:m.verticalDatum,manifestSha:expectedManifestSha,tiles:tiles.length,cells,encodedBytes:bytes,gridCandidate:true,...flags()});catalogues.set(prepared,tiles);return prepared
}
function inTile(t,x,y){
 const fx=(x-t.x0)/t.cellM,fy=(y-t.y0)/t.cellM,eps=1e-8;
 if(fx<-eps||fy<-eps||fx>t.width-1+eps||fy>t.height-1+eps)return null;
 const u=Math.min(t.width-1,Math.max(0,fx)),v=Math.min(t.height-1,Math.max(0,fy)),i=Math.min(t.width-2,Math.floor(u)),j=Math.min(t.height-2,Math.floor(v)),a=u-i,b=v-j;
 // Samples are cell CENTERS, rows increase northward, no extrapolation,
 // no fill of NoData and no stitch between independent tiles.
 const z=[t.values[j*t.width+i],t.values[j*t.width+i+1],t.values[(j+1)*t.width+i],t.values[(j+1)*t.width+i+1]];
 if(!z.every(zOK))return null;return (1-a)*(1-b)*z[0]+a*(1-b)*z[1]+(1-a)*b*z[2]+a*b*z[3]
}
function sample(tiles,x,y){
 if(!validXY(x,y))return {status:'OUTSIDE',altitudeM:null};let value=null,found=0;
 for(const t of tiles){const z=inTile(t,x,y);if(z===null)continue;if(value!==null&&Math.abs(z-value)>1e-6)return {status:'CONFLICT',altitudeM:null};value=z;found++}
 return {status:found?'CANDIDATE':'NO-DATA',altitudeM:value}
}
export function sampleTerrainXY(prepared,x,y){const tiles=catalogues.get(prepared);ck(tiles,'TERRAIN-NON-VERIFIE');return {...sample(tiles,x,y),...flags()}}
export function buildTerrainOverlay(prepared,item,{explicit=false,signal}={}){
 const tiles=catalogues.get(prepared);ck(explicit===true&&tiles,'TERRAIN-CONSENTEMENT');ck(['trace','itineraire'].includes(item?.type)&&Array.isArray(item.segments)&&item.segments.length>0&&item.segments.length<=Q.maxPoints,'TRACE');
 const active=()=>ck(!signal?.aborted,'INTERROMPU');let count=0,samples=0,knownPoints=0,maskedEdges=0,conflicts=0,outsidePoints=0,densePoints=0,denseKnownPoints=0;
 const read=(x,y)=>{active();ck(++samples<=Q.maxSamples,'TERRAIN-SAMPLE-BUDGET');const z=sample(tiles,x,y);if(z.status==='CONFLICT')conflicts++;return z.altitudeM};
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
  active();return {status:denseKnownPoints?'TERRAIN-CANDIDATE':'TERRAIN-ABSENT',overlay:{type:item.type,segments},denseOverlay:{type:item.type,segments:denseSegments},denseItem:{type:item.type,segments:denseSegments.map(s=>s.map(p=>({lat:p.lat,lon:p.lon,ele:null})))},sourceId:prepared.sourceId,revision:prepared.revision,verticalDatum:prepared.verticalDatum,manifestSha:prepared.manifestSha,knownPoints,points:count,densePoints,denseKnownPoints,samples,maskedEdges,conflicts,outsidePoints,originalModified:false,sampledContinuityOnly:true,...flags()}
 }catch(e){if(!/BUDGET/.test(e.message))throw e;return {status:'TERRAIN-BUDGET-REVIEW',overlay:null,knownPoints:0,points:count,samples,maskedEdges,conflicts,outsidePoints,originalModified:false,...flags()}}
}

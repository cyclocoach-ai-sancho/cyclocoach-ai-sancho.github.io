// R32Z: bounded offline reader for the uncompressed single-strip Float32
// PixelIsArea/WGS-independent Lambert-93 candidate MNT format of R20D.
// The archive integrity and georeferencing checks do not certify its source,
// vertical datum, acquisition date, road surface, accuracy or road grade.
import {validXY} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
export const TIFF_RULES=Object.freeze({maxTiles:6,maxTileBytes:24*1024*1024,maxBytes:96*1024*1024,maxCells:24_000_000,maxManifestBytes:64*1024,maxEntries:64,maxCoverageChecks:2_000_000});
const Q=TIFF_RULES,ck=(v,m)=>{if(!v)throw Error(m)},finite=Number.isFinite,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=160;
const zOK=z=>finite(z)&&z>=-500&&z<=9000,keys=(o,a)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===a.length&&a.every(k=>Object.hasOwn(o,k)),size=s=>new TextEncoder().encode(s).length;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const catalogues=new WeakMap(),flags=()=>({sourceAuthenticityProven:false,verticalDatumVerified:false,roadElevationProven:false,gradeQualified:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const descriptorKeys=['sourceId','revision','horizontalCrs','verticalDatum'];
function checkDescriptor(m){ck(descriptorKeys.every(k=>token(m[k]))&&m.horizontalCrs==='EPSG:2154'&&!/^(unknown|unspecified|inconnu|none)$/i.test(m.verticalDatum),'MNT-DATUM-OU-SOURCE')}
function decode(bytes){
 ck(bytes.length>=32&&bytes.length<=Q.maxTileBytes,'MNT-TIFF-TAILLE');const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const le=bytes[0]===73&&bytes[1]===73;ck(le||bytes[0]===77&&bytes[1]===77,'MNT-TIFF-ORDRE');
 const range=(o,n)=>ck(Number.isSafeInteger(o)&&Number.isSafeInteger(n)&&o>=0&&n>=0&&o+n<=bytes.length,'MNT-TIFF-BORNES'),u16=o=>{range(o,2);return v.getUint16(o,le)},u32=o=>{range(o,4);return v.getUint32(o,le)},f64=o=>{range(o,8);return v.getFloat64(o,le)};
 ck(u16(2)===42,'MNT-TIFF-FORMAT');const dir=u32(4);ck(dir>=8,'MNT-TIFF-IFD');const n=u16(dir);ck(n>0&&n<=Q.maxEntries,'MNT-TIFF-IFD');const end=dir+2+12*n+4;range(dir,end-dir);ck(u32(end-4)===0,'MNT-TIFF-MULTI-IFD');
 const types={2:1,3:2,4:4,12:8},tags=new Map();let metaEnd=end;
 for(let i=0;i<n;i++){
  const p=dir+2+12*i,t=u16(p),typ=u16(p+2),cnt=u32(p+4),width=types[typ];
  ck(width&&cnt>0&&cnt<=1024&&!tags.has(t),'MNT-TIFF-TAG');const len=cnt*width,o=len<=4?p+8:u32(p+8);range(o,len);
  if(len>4){ck(o>=8&&(o+len<=dir||o>=end),'MNT-TIFF-TAG-BORNES');metaEnd=Math.max(metaEnd,o+len)}
  tags.set(t,{typ,cnt,o})
 }
 const read=(id,typ,cnt=null)=>{const a=tags.get(id);ck(a&&a.typ===typ&&(cnt===null||a.cnt===cnt),'MNT-TIFF-TAG-'+id);return a};
 const scalar=(id,allowed=[3,4])=>{const a=tags.get(id);ck(a&&a.cnt===1&&allowed.includes(a.typ),'MNT-TIFF-TAG-'+id);return a.typ===3?u16(a.o):u32(a.o)};
 const arr=(id,typ,cnt=null)=>{const a=read(id,typ,cnt),at=typ===3?u16:f64;return Array.from({length:a.cnt},(_,i)=>at(a.o+i*types[typ]))};
 const ascii=id=>{const a=read(id,2);return new TextDecoder('ascii',{fatal:true}).decode(bytes.subarray(a.o,a.o+a.cnt)).replace(/\0+$/,'').trim()};
 const w=scalar(256),h=scalar(257);ck(w>=2&&h>=2&&w*h<=Q.maxCells,'MNT-TIFF-DIMENSIONS');
 ck(scalar(258,[3])===32&&scalar(259,[3])===1&&scalar(262,[3])===1&&scalar(277,[3])===1&&scalar(278)===h&&scalar(339,[3])===3,'MNT-TIFF-ENCODAGE');
 ck(!tags.has(274)||scalar(274,[3])===1,'MNT-TIFF-ORIENTATION');ck(!tags.has(284)||scalar(284,[3])===1,'MNT-TIFF-PLANAR');ck(!tags.has(317)||scalar(317,[3])===1,'MNT-TIFF-PREDICTOR');
 ck(![322,323,324,325,34264,330,338].some(t=>tags.has(t)),'MNT-TIFF-GEOMETRIE-NON-SUPPORTEE');
 const data=scalar(273,[4]),dataLen=scalar(279,[4]);ck(data>=metaEnd&&dataLen===w*h*4&&data+dataLen===bytes.length,'MNT-TIFF-STRIP');
 const scale=arr(33550,12,3),tie=arr(33922,12,6);ck(finite(scale[0])&&scale[0]>=.1&&scale[0]<=100&&scale[0]===scale[1]&&scale[2]===0&&tie.every(finite)&&tie[0]===0&&tie[1]===0&&tie[2]===0&&tie[5]===0,'MNT-TIFF-TRANSFORM');
 const cell=scale[0],x0=tie[3]+cell/2,y0=tie[4]-cell/2;
 ck(validXY(x0,y0)&&validXY(x0+(w-1)*cell,y0-(h-1)*cell),'MNT-TIFF-COORDONNEES');
 const g=arr(34735,3);ck(g.length>=4&&g[0]===1&&g[1]===1&&g[2]===0&&g[3]>0&&g.length>=4+4*g[3]&&g.slice(4+4*g[3]).every(x=>x===0),'MNT-GEOKEYS');const geo=new Map();
 for(let i=4;i<4+4*g[3];i+=4){const [k,loc,c,val]=g.slice(i,i+4);ck(k&&c&&!geo.has(k),'MNT-GEOKEYS');geo.set(k,{loc,c,val})}
 const eq=(k,val)=>{const a=geo.get(k);return !!a&&a.loc===0&&a.c===1&&a.val===val};
 ck(eq(1024,1)&&eq(1025,1),'MNT-PIXEL-IS-AREA');
 // Original R20D uses a user-defined projection with EPSG citation and the
 // six Lambert-93 parameters, but incomplete geodetic/vertical keys.
 const crs=geo.get(3072);let crsEvidence;
 if(eq(3072,2154)){
  // Narrow branch: do not accept contradictory alternate projection keys.
  ck([...geo.keys()].every(k=>[1024,1025,1026,3072,3076].includes(k))&&(!geo.has(3076)||eq(3076,9001))&&(!geo.has(1026)||(geo.get(1026).loc===34737&&geo.get(1026).c===10&&geo.get(1026).val===0&&ascii(34737)==='EPSG:2154|')),'MNT-CRS-CONFLICT');crsEvidence='EPSG-KEY';
 }else{
  ck(crs&&eq(3072,32767)&&eq(3074,32767)&&eq(3075,8)&&eq(3076,9001)&&eq(2052,9001)&&eq(2054,9102),'MNT-CRS');
  ck([...geo.keys()].every(k=>[1024,1025,1026,2048,2050,2051,2052,2054,2056,3072,3074,3075,3076,3078,3079,3084,3085,3086,3087].includes(k)),'MNT-CRS-CONFLICT');
  ck([2048,2050,2051,2056].every(k=>eq(k,32767)),'MNT-CRS-CONFLICT');
  const citation=geo.get(1026);ck(citation?.loc===34737&&citation.c===10&&citation.val===0&&ascii(34737)==='EPSG:2154|','MNT-CRS-CITATION');
  const pars=arr(34736,12,6),ids=[3078,3079,3084,3085,3086,3087],expected=[49,44,3,46.5,700000,6600000];
  ck(pars.every((x,i)=>finite(x)&&Math.abs(x-expected[i])<=1e-8)&&ids.every((k,i)=>{const a=geo.get(k);return a?.loc===34736&&a.c===1&&a.val===i}),'MNT-CRS-PARAMETRES');
  crsEvidence='DECLARED-EPSG-CITATION-LAMBERT-PARAMETERS-INCOMPLETE-DATUM';
 }
 const nd=ascii(42113);ck(/^-?\d+(?:\.\d+)?$/.test(nd)&&finite(Number(nd))&&!zOK(Number(nd)),'MNT-NODATA');const noData=Number(nd);
 const value=(i,j)=>{const z=v.getFloat32(data+(j*w+i)*4,le);return z!==noData&&zOK(z)?z:null};
 function bilinear(x,y){
  const fx=(x-x0)/cell,fy=(y0-y)/cell,eps=1e-8;
  if(fx<-eps||fy<-eps||fx>w-1+eps||fy>h-1+eps)return {inside:false,z:null};
  const u=Math.min(w-1,Math.max(0,fx)),v=Math.min(h-1,Math.max(0,fy)),i=Math.min(w-2,Math.floor(u)),j=Math.min(h-2,Math.floor(v)),a=u-i,b=v-j,zz=[value(i,j),value(i+1,j),value(i,j+1),value(i+1,j+1)];
  if(!zz.every(zOK))return {inside:true,z:null};return {inside:true,z:(1-a)*(1-b)*zz[0]+a*(1-b)*zz[1]+(1-a)*b*zz[2]+a*b*zz[3]}
 }
 return {cells:w*h,crsEvidence,bilinear,x0,y0,cell,w,h}
}
export async function prepareGeoTiffTerrain(manifestRaw,provider,{explicit=false,expectedManifestSha,signal}={}){
 const active=()=>ck(!signal?.aborted,'INTERROMPU');ck(explicit===true&&typeof manifestRaw==='string'&&typeof provider==='function'&&hex(expectedManifestSha),'MNT-CONSENTEMENT');active();
 ck(manifestRaw.length<=Q.maxManifestBytes&&size(manifestRaw)<=Q.maxManifestBytes&&await digestText(manifestRaw)===expectedManifestSha,'MNT-MANIFESTE-EMPREINTE');const m=JSON.parse(manifestRaw);
 ck(keys(m,['schema',...descriptorKeys,'tiles'])&&m.schema==='CCAI-geotiff-terrain-set-v1'&&Array.isArray(m.tiles)&&m.tiles.length>0&&m.tiles.length<=Q.maxTiles,'MNT-MANIFESTE');checkDescriptor(m);
 const seen=new Set(),tiles=[];let bytes=0,cells=0;
 for(const e of m.tiles){
  active();ck(keys(e,['id','sha256'])&&token(e.id)&&/^[A-Za-z0-9_-][A-Za-z0-9._-]*\.tif$/i.test(e.id)&&!e.id.includes('..')&&hex(e.sha256)&&!seen.has(e.id),'MNT-ENTREE');seen.add(e.id);
  const external=await provider(e.id);active();ck(external instanceof Uint8Array&&external.byteLength<=Q.maxTileBytes,'MNT-TIFF-BUDGET');bytes+=external.byteLength;ck(bytes<=Q.maxBytes,'MNT-OCTETS-BUDGET');
  // Own the exact bytes before verifying, never keep a mutable caller view.
  const raw=new Uint8Array(external);ck(await sha(raw)===e.sha256,'MNT-TIFF-EMPREINTE');active();const tile=decode(raw);cells+=tile.cells;ck(cells<=Q.maxCells,'MNT-CELL-BUDGET');tiles.push(tile)
 }
 active();const prepared=Object.freeze({schema:'CCAI-prepared-geotiff-terrain-v1',sourceId:m.sourceId,revision:m.revision,horizontalCrs:m.horizontalCrs,verticalDatum:m.verticalDatum,manifestSha:expectedManifestSha,tiles:tiles.length,cells,binaryBytes:bytes,crsEvidence:Object.freeze([...new Set(tiles.map(t=>t.crsEvidence))]),...flags()});catalogues.set(prepared,tiles);return prepared
}
export function sampleGeoTiffXY(prepared,x,y){
 const tiles=catalogues.get(prepared);ck(tiles,'MNT-NON-VERIFIE');if(!validXY(x,y))return {status:'OUTSIDE',altitudeM:null,...flags()};
 let value=null,found=false,missing=false;for(const t of tiles){const {inside,z}=t.bilinear(x,y);if(!inside)continue;found=true;if(z===null){missing=true;continue}if(value!==null&&Math.abs(z-value)>1e-6)return {status:'CONFLICT',altitudeM:null,...flags()};value=z}
 return {status:!found?'OUTSIDE':missing?'NO-DATA':value===null?'NO-DATA':'CANDIDATE',altitudeM:missing?null:value,...flags()}
}
export const isPreparedGeoTiff=prepared=>catalogues.has(prepared);

// Inspect every bilinear cell interval crossed by the geometric segment,
// including boundary locations. This is separate from the 5m relief
// sampling: a narrow NoData gap must not be bridged just because it falls
// between two relief samples. In overlap, inspect interval ends/midpoint.
// A budget refusal is UNKNOWN, never a successful coverage proof.
export function checkGeoTiffSegment(prepared,ax,ay,bx,by,{explicit=false,maxChecks=Q.maxCoverageChecks,signal}={}){
 const tiles=catalogues.get(prepared);ck(explicit===true&&tiles&&Number.isSafeInteger(maxChecks)&&maxChecks>=0&&maxChecks<=Q.maxCoverageChecks,'MNT-CONSENTEMENT');
 const active=()=>ck(!signal?.aborted,'INTERROMPU');active();if(!validXY(ax,ay)||!validXY(bx,by))return {status:'NO-DATA',checks:0};
 let checks=0;const times=[0,1],xmin=Math.min(ax,bx),xmax=Math.max(ax,bx),ymin=Math.min(ay,by),ymax=Math.max(ay,by);
 const cross=(a,b,o,n,step)=>{if(a===b)return;const lo=Math.max(0,Math.ceil((Math.min(a,b)-o)/step)),hi=Math.min(n-1,Math.floor((Math.max(a,b)-o)/step));for(let i=lo;i<=hi;i++){const t=(o+i*step-a)/(b-a);if(t>0&&t<1){if(times.length>maxChecks+2)throw Error('MNT-COVERAGE-BUDGET');times.push(t)}}};
 try{
  for(const t of tiles){active();const x1=t.x0+(t.w-1)*t.cell,y1=t.y0-(t.h-1)*t.cell;if(xmax<t.x0||xmin>x1||ymax<y1||ymin>t.y0)continue;cross(ax,bx,t.x0,t.w,t.cell);cross(ay,by,y1,t.h,t.cell)}
  times.sort((a,b)=>a-b);let last=null;const probe=t=>{active();if(checks>=maxChecks)throw Error('MNT-COVERAGE-BUDGET');checks++;return sampleGeoTiffXY(prepared,ax+(bx-ax)*t,ay+(by-ay)*t).status};
  for(const t of times){if(t===last)continue;if(last!==null){const mid=probe((last+t)/2);if(mid!=='CANDIDATE')return {status:mid,checks}}const status=probe(t);if(status!=='CANDIDATE')return {status,checks};last=t}
  return {status:'CANDIDATE',checks}
 }catch(e){if(e.message==='MNT-COVERAGE-BUDGET')return {status:'BUDGET-REVIEW',checks};throw e}
}

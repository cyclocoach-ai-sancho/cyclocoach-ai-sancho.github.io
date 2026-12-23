// R35L: offline RGE ALTI v2 ASCII Grid -> narrow R32Z candidate GeoTIFF.
// No network, no route coordinates, no resampling, no persistence or activation.
// ASC has no embedded CRS/datum; never infer these from coordinates or filenames.
import {validXY} from '../legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {prepareGeoTiffTerrain,TIFF_RULES} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const encoder=new TextEncoder();
const isSha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const numeric=s=>typeof s==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)&&finite(Number(s));
const knownZ=z=>finite(z)&&z>=-500&&z<=9000;
const SOURCE='IGN-RGE-ALTI-2.0-ASC-DERIVED';
export const RGE_ASC_RULES=Object.freeze({ncols:1000,nrows:1000,steps:Object.freeze([1,5]),maxRawTileBytes:24*1024*1024,maxRawBatchBytes:96*1024*1024,outputNoData:-9999});
const Q=RGE_ASC_RULES;
const flags=()=>({sourceAuthenticityProven:false,verticalDatumVerified:false,roadElevationProven:false,gradeQualified:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const active=s=>ck(!s?.aborted,'INTERRUPTED');
function header(raw,expected){
 let src;
 try{src=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{throw Error('ASC-UTF8')}
 // ASCII Grid is a line-oriented raster, row 0 is the north side.
 // Refuse ambiguous mixed registration, duplicate keys, missing NoData.
 const lines=src.split(/\r?\n/);while(lines.length&&lines.at(-1).trim()==='')lines.pop();
 const fields=new Map();
 for(let i=0;i<6;i++){
  const m=lines[i]?.trim().match(/^([a-zA-Z_]+)\s+(\S+)$/);
  ck(m&&numeric(m[2]),'ASC-HEADER');const key=m[1].toLowerCase();
  ck(['ncols','nrows','xllcorner','yllcorner','xllcenter','yllcenter','cellsize','nodata_value'].includes(key)&&!fields.has(key),'ASC-HEADER');
  fields.set(key,Number(m[2]))
 }
 const w=fields.get('ncols'),h=fields.get('nrows'),cell=fields.get('cellsize'),noData=fields.get('nodata_value');
 ck(w===Q.ncols&&h===Q.nrows&&Q.steps.includes(cell)&&cell===expected.stepM,'ASC-DIMENSION-OR-STEP');
 ck(finite(noData)&&!knownZ(noData),'ASC-NODATA');
 const corner=fields.has('xllcorner')&&fields.has('yllcorner')&&!fields.has('xllcenter')&&!fields.has('yllcenter'),
  center=fields.has('xllcenter')&&fields.has('yllcenter')&&!fields.has('xllcorner')&&!fields.has('yllcorner');
 ck(corner||center,'ASC-REGISTRATION');
 const x0=fields.get(corner?'xllcorner':'xllcenter')+(corner?cell/2:0);
 const y0=fields.get(corner?'yllcorner':'yllcenter')+(h-1)*cell+(corner?cell/2:0);
 ck(validXY(x0,y0)&&validXY(x0+(w-1)*cell,y0-(h-1)*cell),'ASC-OUTSIDE-LAMBERT93');
 // Require the caller's independent declared tile bounds from delivery
 // metadata; do not silently relabel an arbitrary raster as France/IGN69.
 ck(x0===expected.nwCenterX&&y0===expected.nwCenterY,'ASC-LOCATION-MISMATCH');
 ck(lines.length===h+6,'ASC-ROW-COUNT');
 return {lines,w,h,cell,noData,x0,y0,registration:corner?'LOWER-LEFT-CORNER':'LOWER-LEFT-CENTRE'};
}
// Minimal classic TIFF, little endian, float32, one strip, PixelIsArea,
// EPSG:2154. Coordinates of original samples are retained at pixel centres.
function writeTiff(g,signal){
 const {w,h,cell,x0,y0,noData,lines}=g,nd=Q.outputNoData;
 const tags=[
  [256,4,[w]],[257,4,[h]],[258,3,[32]],[259,3,[1]],[262,3,[1]],
  [273,4,[0]],[277,3,[1]],[278,4,[h]],[279,4,[w*h*4]],[339,3,[3]],
  [33550,12,[cell,cell,0]],[33922,12,[0,0,0,x0-cell/2,y0+cell/2,0]],
  [34735,3,[1,1,0,4,1024,0,1,1,1025,0,1,1,3072,0,1,2154,3076,0,1,9001]],
  [42113,2,[...encoder.encode(String(nd)),0]]
 ];
 const sizes={2:1,3:2,4:4,12:8},end=8+2+tags.length*12+4;
 const metadata=tags.reduce((n,[,t,a])=>n+(a.length*sizes[t]>4?a.length*sizes[t]:0),end);
 ck(metadata+w*h*4<=TIFF_RULES.maxTileBytes,'TIFF-SIZE');
 const out=new Uint8Array(metadata+w*h*4),v=new DataView(out.buffer);out[0]=out[1]=73;v.setUint16(2,42,true);v.setUint32(4,8,true);v.setUint16(8,tags.length,true);
 let offset=end;
 for(let i=0;i<tags.length;i++){
  const [id,type,a]=tags[i],p=10+12*i,values=id===273?[metadata]:a,size=values.length*sizes[type];
  v.setUint16(p,id,true);v.setUint16(p+2,type,true);v.setUint32(p+4,values.length,true);
  let loc=p+8;if(size>4){loc=offset;v.setUint32(p+8,loc,true);offset+=size}
  values.forEach((value,k)=>{const at=loc+k*sizes[type];if(type===2)v.setUint8(at,value);else if(type===3)v.setUint16(at,value,true);else if(type===4)v.setUint32(at,value,true);else v.setFloat64(at,value,true)})
 }
 let nodataCells=0,knownCells=0,maxFloat32DeltaM=0;
 for(let j=0;j<h;j++){
  active(signal);const row=lines[j+6].trim().split(/\s+/);ck(row.length===w,'ASC-COLUMN-COUNT');
  for(let i=0;i<w;i++){
   const s=row[i];ck(numeric(s),'ASC-CELL');const z=Number(s);
   if(z===noData){v.setFloat32(metadata+(j*w+i)*4,nd,true);nodataCells++;continue}
   ck(knownZ(z),'ASC-ELEVATION-RANGE');const f=Math.fround(z);
   ck(knownZ(f),'ASC-FLOAT32');maxFloat32DeltaM=Math.max(maxFloat32DeltaM,Math.abs(f-z));knownCells++;
   v.setFloat32(metadata+(j*w+i)*4,f,true)
  }
 }
 return {out,nodataCells,knownCells,maxFloat32DeltaM};
}
function descriptor(o){
 ck(o&&o.product==='RGE-ALTI-2.0'&&o.horizontalCrs==='EPSG:2154'&&o.verticalDatum==='IGN69','ASC-SOURCE-OR-DATUM');
 ck(typeof o.edition==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.edition)&&Number.isFinite(Date.parse(o.edition))&&new Date(o.edition).toISOString().slice(0,10)===o.edition,'ASC-EDITION');
 return {sourceId:SOURCE,revision:o.edition,horizontalCrs:o.horizontalCrs,verticalDatum:o.verticalDatum}
}
export async function convertRgeAltiBatch(entries,declared,{explicit=false,signal}={}){
 ck(explicit===true&&Array.isArray(entries)&&entries.length>=1&&entries.length<=TIFF_RULES.maxTiles,'ASC-CONSENT-OR-COUNT');active(signal);
 const desc=descriptor(declared),seen=new Set(),tiles=[],sourceReceipts=[],derived=new Map();let total=0;
 // Copy immutable metadata now, before asynchronous digest work.
 const work=entries.map(e=>{
  ck(e&&typeof e.id==='string'&&/^[A-Za-z0-9_-][A-Za-z0-9._-]*\.asc$/i.test(e.id)&&e.id.length<=150&&!e.id.includes('..')&&!seen.has(e.id.toLowerCase()),'ASC-TILE-ID');seen.add(e.id.toLowerCase());
  ck(e.raw instanceof Uint8Array&&e.raw.length>0&&e.raw.length<=Q.maxRawTileBytes&&isSha(e.expectedSha256)&&Q.steps.includes(e.stepM)&&finite(e.nwCenterX)&&finite(e.nwCenterY),'ASC-TILE-METADATA');
  total+=e.raw.length;ck(total<=Q.maxRawBatchBytes,'ASC-RAW-BUDGET');
  return {...e,raw:new Uint8Array(e.raw)}
 });
 for(const e of work){
  active(signal);const rawSha=await sha(e.raw);ck(rawSha===e.expectedSha256,'ASC-SHA256');active(signal);
  const g=header(e.raw,e),converted=writeTiff(g,signal),id=e.id.replace(/\.asc$/i,'.tif'),out=converted.out,outSha=await sha(out);active(signal);
  derived.set(id,out);tiles.push({id,sha256:outSha});
  sourceReceipts.push(Object.freeze({sourceId:e.id,sourceSha256:rawSha,sourceBytes:e.raw.length,derivedId:id,derivedSha256:outSha,derivedBytes:out.length,stepM:g.cell,nwCenterX:g.x0,nwCenterY:g.y0,registration:g.registration,sourceNoData:g.noData,knownCells:converted.knownCells,nodataCells:converted.nodataCells,maxFloat32DeltaM:converted.maxFloat32DeltaM}))
 }
 // Reopen via the real historical reader, exactly as imported TIFF would be.
 const manifest=JSON.stringify({schema:'CCAI-geotiff-terrain-set-v1',...desc,tiles}),manifestSha=await sha(encoder.encode(manifest));
 const terrain=await prepareGeoTiffTerrain(manifest,id=>derived.get(id),{explicit:true,expectedManifestSha:manifestSha,signal});active(signal);
 return Object.freeze({status:'RGE-ASC-CANDIDATE-CONVERTED',terrain,manifest,manifestSha,sourceReceipts:Object.freeze(sourceReceipts),readDerivedBytes:id=>{const b=derived.get(id);ck(b,'DERIVED-TILE-ID');return b.slice()},sourceModified:false,resampled:false,declaredDatumOnly:true,...flags()})
}

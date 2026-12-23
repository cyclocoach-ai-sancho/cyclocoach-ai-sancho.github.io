// R36B — adjacent source-cell halo study, not active. Reuse R35L and R32Z.
// A halo copies only genuine cells of the same declared RGE delivery/step;
// do not extrapolate, fill missing values, alter original samples or qualify road grade.
import {convertRgeAltiBatch,RGE_ASC_RULES} from '../r35/rge-alti-import.mjs';
import {prepareGeoTiffTerrain,TIFF_RULES} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
const ck=(ok,msg)=>{if(!ok)throw Error(msg)}, active=s=>ck(!s?.aborted,'INTERRUPTED');
const W=RGE_ASC_RULES.ncols,H=RGE_ASC_RULES.nrows,ND=RGE_ASC_RULES.outputNoData;
const enc=new TextEncoder();const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
// Only internal TIFFs issued by the exact converter in this call are used.
// Decode its fixed little-endian one-strip layout, preserving metadata.
function layout(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 ck(bytes[0]===73&&bytes[1]===73&&d.getUint16(2,true)===42&&d.getUint32(4,true)===8,'HALO-LAYOUT');
 const count=d.getUint16(8,true);ck(count===14,'HALO-LAYOUT');const m=new Map();
 for(let k=0;k<count;k++){const p=10+12*k;const id=d.getUint16(p,true);ck(!m.has(id),'HALO-LAYOUT');m.set(id,p)}
 const field=id=>{const p=m.get(id);ck(p!==undefined&&d.getUint16(p+2,true)===4&&d.getUint32(p+4,true)===1,'HALO-LAYOUT');return p+8};
 const offset=d.getUint32(field(273),true);ck(d.getUint32(field(256),true)===W&&d.getUint32(field(257),true)===H&&d.getUint32(field(278),true)===H&&d.getUint32(field(279),true)===W*H*4&&offset+W*H*4===bytes.length,'HALO-LAYOUT');
 return {offset,field,cell:(i,j)=>d.getFloat32(offset+4*(j*W+i),true)};
}
const gridKey=(x,y,s)=>`${x}:${y}:${s}`;
function overlap(a,b){const x1=a.nwCenterX-a.stepM/2,x2=b.nwCenterX-b.stepM/2,y1=a.nwCenterY+a.stepM/2,y2=b.nwCenterY+b.stepM/2;return Math.min(x1+W*a.stepM,x2+W*b.stepM)>Math.max(x1,x2)&&Math.min(y1,y2)>Math.max(y1-H*a.stepM,y2-H*b.stepM)}
export async function prepareRgeAltiHaloStudy(entries,declared,{explicit=false,signal}={}){
 ck(explicit===true,'HALO-CONSENTEMENT');active(signal);
 const source=await convertRgeAltiBatch(entries,declared,{explicit:true,signal});active(signal);
 const originals=source.sourceReceipts.map(r=>({...r,bytes:source.readDerivedBytes(r.derivedId)}));
 // A mixed step or an ambiguous overlapping source cell grid is not a seam.
 ck(originals.every(r=>r.stepM===originals[0].stepM),'HALO-MIXED-STEP');
 for(let i=0;i<originals.length;i++)for(let j=i+1;j<originals.length;j++)ck(!overlap(originals[i],originals[j]),'HALO-OVERLAPPING-ORIGINALS');
 const byGrid=new Map();for(const t of originals){active(signal);ck(await sha(t.bytes)===t.derivedSha256,'HALO-SOURCE');t.layout=layout(t.bytes);byGrid.set(gridKey(t.nwCenterX,t.nwCenterY,t.stepM),t)}
 const derived=new Map(),receipts=[],tiles=[];let totalBytes=0,totalCells=0;
 for(const a of originals){
  active(signal);const x=a.nwCenterX,y=a.nwCenterY,s=a.stepM;
  const east=byGrid.get(gridKey(x+W*s,y,s)),south=byGrid.get(gridKey(x,y-H*s,s)),se=byGrid.get(gridKey(x+W*s,y-H*s,s));
  // Extend east/south by ONE actual adjacent centre only when that neighbour
  // exists. A diagonal alone does not permit crossing either missing edge.
  const w=W+Number(!!east),h=H+Number(!!south),corner=!!(east&&south&&se);const off=a.layout.offset;
  const out=new Uint8Array(off+w*h*4);out.set(a.bytes.subarray(0,off));const view=new DataView(out.buffer);
  for(const [id,value] of [[256,w],[257,h],[278,h],[279,w*h*4]])view.setUint32(a.layout.field(id),value,true);
  let copiedCells=0,unavailableCornerCells=0,sourceNoDataCopied=0;
  for(let j=0;j<h;j++){
   active(signal);
   // Preserve original float32 sample bytes on every row.
   if(j<H)out.set(a.bytes.subarray(off+j*W*4,off+(j+1)*W*4),off+j*w*4);
   for(let i=j<H?W:0;i<w;i++){
    const donor=j<H?east:i<W?south:corner?se:null;
    const z=donor?donor.layout.cell(i<W?i:0,j<H?j:0):ND;
    if(donor){copiedCells++;if(z===ND)sourceNoDataCopied++}else unavailableCornerCells++;
    view.setFloat32(off+4*(j*w+i),z,true);
   }
  }
  ck(copiedCells+unavailableCornerCells===w*h-W*H,'HALO-CELL-ACCOUNTING');
  totalBytes+=out.length;totalCells+=w*h;ck(out.length<=TIFF_RULES.maxTileBytes&&totalBytes<=TIFF_RULES.maxBytes&&totalCells<=TIFF_RULES.maxCells,'HALO-BUDGET');
  const id=a.derivedId.replace(/\.tif$/i,'-halo.tif'),hash=await sha(out);active(signal);derived.set(id,out);tiles.push({id,sha256:hash});
  receipts.push(Object.freeze({sourceId:a.sourceId,sourceSha256:a.sourceSha256,originalDerivedSha256:a.derivedSha256,derivedId:id,derivedSha256:hash,width:w,height:h,stepM:s,nwCenterX:x,nwCenterY:y,copiedCells,sourceNoDataCopied,unavailableCornerCells,eastSourceId:east?.sourceId??null,southSourceId:south?.sourceId??null,diagonalSourceId:corner?se.sourceId:null}));
 }
 const originalManifest=JSON.parse(source.manifest),manifest=JSON.stringify({...originalManifest,sourceId:'IGN-RGE-ALTI-2.0-ASC-HALO-STUDY',tiles}),manifestSha=await sha(enc.encode(manifest));active(signal);
 const terrain=await prepareGeoTiffTerrain(manifest,id=>derived.get(id),{explicit:true,expectedManifestSha:manifestSha,signal});active(signal);
 return Object.freeze({status:'RGE-ADJACENT-CELL-HALO-STUDY',terrain,manifest,manifestSha,sourceReceipts:source.sourceReceipts,haloReceipts:Object.freeze(receipts),readDerivedBytes:id=>{const b=derived.get(id);ck(b,'HALO-TILE-ID');return b.slice()},sourceModified:false,resampled:false,declaredDatumOnly:true,sourceAuthenticityProven:false,verticalDatumVerified:false,roadElevationProven:false,gradeQualified:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
}

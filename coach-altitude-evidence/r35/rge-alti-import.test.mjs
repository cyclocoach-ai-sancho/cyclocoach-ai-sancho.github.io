import test from 'node:test';
import assert from 'node:assert/strict';
import {convertRgeAltiBatch as convert} from './rge-alti-import.mjs';
import {sampleGeoTiffXY,checkGeoTiffSegment,prepareGeoTiffTerrain} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
const enc=new TextEncoder(),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const desc={product:'RGE-ALTI-2.0',horizontalCrs:'EPSG:2154',verticalDatum:'IGN69',edition:'2020-10-20'};
const row=Array(1000).fill('100.125').join(' '),row1=Array(1000).fill('101.5').join(' '),row0='-99999 '+row.slice(8);
// Full documented dimensions, fabricated elevations only.
function fixture({step=5,center=false,x=700000,y=6600000,headerEdit=s=>s,rowsEdit=s=>s,missing=true}={}){
 const xll=x-(center?0:step/2),yll=y-999*step-(center?0:step/2);
 const h='ncols 1000\nnrows 1000\nxll'+(center?'center':'corner')+' '+xll+'\nyll'+(center?'center':'corner')+' '+yll+'\ncellsize '+step+'\nNODATA_value -99999\n';
 return enc.encode(headerEdit(h)+rowsEdit([missing?row0:row,row1,...Array(998).fill(row)].join('\n'))+'\n')
}
async function entry(raw,{id='source.asc',stepM=5,nwCenterX=700000,nwCenterY=6600000,expectedSha256}={}){return {raw,id,stepM,nwCenterX,nwCenterY,expectedSha256:expectedSha256??await sha(raw)}}
test('R35L 5 m grid conversion: sample centres, northern row, NoData, original SHA, unchanged bytes',async()=>{
 const raw=fixture(),e=await entry(raw),r=await convert([e],desc,{explicit:true});
 const s=r.sourceReceipts[0];assert.equal(s.sourceSha256,e.expectedSha256);assert.equal(await sha(raw),e.expectedSha256);assert.equal(s.knownCells,999999);assert.equal(s.nodataCells,1);assert.equal(s.registration,'LOWER-LEFT-CORNER');assert.equal(s.maxFloat32DeltaM,0);
 assert.equal(sampleGeoTiffXY(r.terrain,700000,6600000).status,'NO-DATA');
 assert.equal(sampleGeoTiffXY(r.terrain,700010,6599995).altitudeM,101.5);
 assert.equal(sampleGeoTiffXY(r.terrain,700010,6599992.5).altitudeM,100.8125);
 assert.equal(sampleGeoTiffXY(r.terrain,704995,6595005).altitudeM,100.125);
 assert.equal(r.gradeQualified,false);assert.equal(r.verticalDatumVerified,false);assert.equal(r.resampled,false);
 const derived=r.readDerivedBytes(s.derivedId);assert.equal(await sha(derived),s.derivedSha256);
 derived[0]=0;assert.equal(await sha(r.readDerivedBytes(s.derivedId)),s.derivedSha256);
 const reopened=await prepareGeoTiffTerrain(r.manifest,id=>r.readDerivedBytes(id),{explicit:true,expectedManifestSha:r.manifestSha});
 assert.equal(sampleGeoTiffXY(reopened,700010,6599995).altitudeM,101.5);
});
test('R35L lower-left centre registration at 1 m matches exact sample axis',async()=>{
 const raw=fixture({step:1,center:true}),r=await convert([await entry(raw,{stepM:1})],desc,{explicit:true});
 assert.equal(r.sourceReceipts[0].registration,'LOWER-LEFT-CENTRE');
 assert.equal(sampleGeoTiffXY(r.terrain,700002,6599999).altitudeM,101.5);
 assert.equal(sampleGeoTiffXY(r.terrain,700002,6600000).altitudeM,100.125);
 assert.equal(sampleGeoTiffXY(r.terrain,700002,6600000.1).status,'OUTSIDE');
});
test('R35L adjacent 5 km tiles retain real sample-centre seam; never invent between centres',async()=>{
 const a=await entry(fixture({missing:false}),{id:'a.asc'}),b=await entry(fixture({x:705000,missing:false}),{id:'b.asc',nwCenterX:705000});
 const r=await convert([a,b],desc,{explicit:true});
 assert.equal(r.terrain.tiles,2);assert.equal(sampleGeoTiffXY(r.terrain,704995,6599990).status,'CANDIDATE');
 assert.equal(sampleGeoTiffXY(r.terrain,705000,6599990).status,'CANDIDATE');
 assert.equal(sampleGeoTiffXY(r.terrain,704997.5,6599990).status,'OUTSIDE');
 assert.notEqual(checkGeoTiffSegment(r.terrain,704990,6599990,705010,6599990,{explicit:true}).status,'CANDIDATE');
});
test('R35L unknown datum, wrong location, wrong step, hash mismatch and absent consent rejected',async()=>{
 const raw=fixture(),e=await entry(raw);
 await assert.rejects(convert([e],desc),/CONSENT/);
 await assert.rejects(convert([e],{...desc,verticalDatum:'unknown'},{explicit:true}),/DATUM/);
 await assert.rejects(convert([e],{...desc,horizontalCrs:'EPSG:4326'},{explicit:true}),/DATUM/);
 await assert.rejects(convert([e],{...desc,edition:'2026-02-31'},{explicit:true}),/EDITION/);
 await assert.rejects(convert([{...e,nwCenterX:e.nwCenterX+2.5}],desc,{explicit:true}),/LOCATION/);
 await assert.rejects(convert([{...e,stepM:1}],desc,{explicit:true}),/STEP/);
 await assert.rejects(convert([{...e,expectedSha256:'0'.repeat(64)}],desc,{explicit:true}),/SHA256/);
});
test('R35L duplicate tile ids, malformed ASCII header and mixed origin conventions rejected',async()=>{
 const e=await entry(fixture());
 await assert.rejects(convert([e,{...e,id:'SOURCE.ASC'}],desc,{explicit:true}),/TILE-ID/);
 for(const edit of [s=>s.replace('nrows','ncols'),s=>s.replace('yllcorner','yllcenter'),s=>s.replace('-99999','100')]){
  await assert.rejects(convert([await entry(fixture({headerEdit:edit}))],desc,{explicit:true}),/ASC-(HEADER|REGISTRATION|NODATA)/);
 }
});
test('R35L malformed cell, wrong row/column counts and out-of-range values fail closed',async()=>{
 for(const [edit,err] of [
  [s=>s.replace('100.125','NaN'),/CELL/],
  [s=>s.replace('100.125','10000'),/ELEVATION-RANGE/],
  [s=>s.split('\n').slice(0,-1).join('\n'),/ROW-COUNT/],
  [s=>s.replace('100.125 ',''),/COLUMN-COUNT/]
 ])await assert.rejects(convert([await entry(fixture({rowsEdit:edit}))],desc,{explicit:true}),err);
});
test('R35L aborted import cannot return terrain or produce a route',async()=>{
 const e=await entry(fixture()),control=new AbortController();control.abort();
 await assert.rejects(convert([e],desc,{explicit:true,signal:control.signal}),/INTERRUPTED/);
});

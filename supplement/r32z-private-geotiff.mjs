// Local-only verifier: input is a private directory of pinned original binary
// tiles and externally generated reference probes. Never print identities,
// coordinates, values, names or input bytes; only aggregate diagnostics.
// The independent reference is numeric decoding/interpolation of the same
// MNT, NOT an independent survey of a road surface.
import {readFile} from 'node:fs/promises';import {resolve} from 'node:path';import assert from 'node:assert/strict';
import {prepareGeoTiffTerrain,sampleGeoTiffXY} from '../coach-route-forecast/route-use-v4/geotiff.mjs';
import {analyzeRouteAltitudeV4} from '../coach-route-forecast/route-use-v4/route-altimetry.mjs';
import {inverse} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const [dir,sha]=process.argv.slice(2);assert.ok(dir&&/^[a-f0-9]{64}$/.test(sha??''),'directory and pinned manifest digest required');
const raw=await readFile(resolve(dir,'terrain-manifest.json'),'utf8'),ref=JSON.parse(await readFile(resolve(dir,'private-probes.json'),'utf8'));
assert.ok(Array.isArray(ref)&&ref.length>0&&ref.length<=10000);
const terrain=await prepareGeoTiffTerrain(raw,async id=>new Uint8Array(await readFile(resolve(dir,id))),{explicit:true,expectedManifestSha:sha});
let numeric=0,unknown=0,maxError=0;
for(const p of ref){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.z===null||Number.isFinite(p.z)));const r=sampleGeoTiffXY(terrain,p.x,p.y);
 if(p.z===null){assert.equal(r.altitudeM,null);unknown++}else{assert.equal(r.status,'CANDIDATE');const e=Math.abs(r.altitudeM-p.z);assert.ok(e<=1e-5,'numeric reference disagreement');maxError=Math.max(e,maxError);numeric++}
 assert.equal(r.gradeQualified,false)
}
assert.equal(sampleGeoTiffXY(terrain,-400000,5900000).altitudeM,null);
// Exercise a fabricated geometric line inside the original MNT, never a claimed road.
let profileProven=false;
for(const p of ref.filter(x=>x.z!==null)){
 const end={x:p.x+200,y:p.y};if(sampleGeoTiffXY(terrain,end.x,end.y).status!=='CANDIDATE')continue;
 const item={type:'trace',segments:[[ {...inverse(p.x,p.y),ele:null},{...inverse(end.x,end.y),ele:null} ]]};
 const r=analyzeRouteAltitudeV4(item,{source:'imported',terrain,explicitTerrain:true});
 if(r.localTerrainUsed&&r.profile.status==='PROFILE-COMPLETE'){assert.ok(r.profile.altitudeCoverage>.99999&&!r.gradeQualified&&!r.originalModified);profileProven=true;break}
}
assert.ok(profileProven,'no synthetic real-raster line produced complete descriptive profile');
console.log(JSON.stringify({schema:'R32Z-private-raster-numeric-check-v1',tiles:terrain.tiles,cells:terrain.cells,binaryBytes:terrain.binaryBytes,referenceProbes:ref.length,numeric,unknown,maxNumericErrorM:maxError,outsideRefused:true,syntheticLineRealRasterProfileComplete:profileProven,sourceAuthenticityProven:false,verticalDatumVerified:false,gradeQualified:false,roadSurfaceValidated:false}));

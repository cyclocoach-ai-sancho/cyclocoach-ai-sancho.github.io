// Private offline holdout replay. NEVER publish output, route coordinates,
// FIT hashes or geographic coverage. Input manifests must be exact originals.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyMapSetV4,sealMapSetV4} from '../coach-route-choice/policy-v4/map-set-v4.mjs';
import {digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {prepareGeoTiffTerrain,sampleGeoTiffXY} from '../coach-route-forecast/route-use-v4/geotiff.mjs';
import {preparePersonalEdgeStudy} from '../coach-altitude-evidence/r34/personal-edge-grade.mjs';
import {inspectEdgeFit} from '../coach-altitude-evidence/r34/fit-edge-input.mjs';
import {prepareRoutePreview} from '../coach-altitude-evidence/r34/route-grade-preview.mjs';
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const [maps,fitDir,subsetPath,terrainDir,out]=process.argv.slice(2);
if(!maps||!fitDir||!subsetPath||!terrainDir||!out)throw Error('ARGS');
const sha=b=>createHash('sha256').update(b).digest('hex'),ck=(b,m)=>{if(!b)throw Error(m)};
const mapRaw=await readFile(join(maps,'manifest.json'),'utf8'),mapSha=await digestText(mapRaw);
const mv=await verifyMapSetV4(mapRaw,{expectedManifestSha:mapSha}),raws=[];
for(const r of mv.body.records){const raw=await readFile(join(maps,r.id+'.ccmap.json'),'utf8');ck(await digestText(raw)===r.rawSha256,'MAP-MEMBER-SHA');raws.push(raw)}
ck(await sealMapSetV4(raws)===mapRaw,'MAP-SET-RECONSTRUCTION');
const terrainRaw=await readFile(join(terrainDir,'manifest.json'),'utf8'),terrain=await prepareGeoTiffTerrain(terrainRaw,id=>readFile(join(terrainDir,id)),{explicit:true,expectedManifestSha:await digestText(terrainRaw)});
const subset=JSON.parse(await readFile(subsetPath,'utf8')),ids=[...subset.sha256].sort();
ck(ids.length>1&&new Set(ids).size===ids.length&&ids.every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)),'COHORT');
ck(JSON.stringify((await readdir(fitDir)).filter(x=>x.endsWith('.fit')).sort())===JSON.stringify(ids.map(x=>x+'.fit')),'COHORT-INVENTORY');
async function input(id){const raw=await readFile(join(fitDir,id+'.fit'));ck(sha(raw)===id,'FIT-HASH');return inspectEdgeFit(new Uint8Array(raw),{explicit:true})}
// Predeclared selection solely by approximate MNT exposure, NOT agreement.
// Split at missing coordinates, time gaps or impossible jumps. No stitch.
// First SHA in deterministic order breaks score ties. A 100 m bucket score
// is only a selection heuristic, not a coverage measurement.
let best=null,eligible=0,segments=0;
function evaluateSegments(ride){
 for(const path of ride.segments){
  let points=[],last=null,total=0,bucket=0,score=0,seq=0;
  function flush(){
   if(points.length>=2&&points.length<=100000&&total>=1000){segments++;
    if(best===null||score>best.score){best={id:ride.id,segment:seq,score,distanceM:total,points:points.slice()}}}
   seq++;points=[];last=null;total=0;bucket=0;score=0;
  }
  for(const p of path){
   let xy;try{if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon))throw Error('COORD');xy=forward(p.lat,p.lon);if(!Number.isSafeInteger(p.time))throw Error('TIME')}catch{flush();continue}
   if(last){const dt=p.time-last.time,d=Math.hypot(xy[0]-last.xy[0],xy[1]-last.xy[1]);
    if(dt<1||dt>5||d>30*dt){flush()}
    else {total+=d;bucket+=d;if(bucket>=100){if(sampleGeoTiffXY(terrain,...xy).status==='CANDIDATE')score+=bucket;bucket=0}}
   }
   points.push({lat:p.lat,lon:p.lon,ele:null});last={xy,time:p.time}
  }flush();
 }
}
for(const id of ids){const x=await input(id);if(x.ride){eligible++;evaluateSegments(x.ride)}}
ck(best&&best.score>0,'NO-HOLDOUT-WITH-MNT');
const sample={type:'trace',segments:[best.points]},profile=await prepareRoutePreview({mode:'TRAINING-GENERATED',generated:sample,explicit:true,routeId:'private-holdout',revision:'1',terrain,explicitTerrain:true});
ck(profile.source==='MNT-CANDIDATE','HOLDOUT-MNT-ABSENT');
const study=await preparePersonalEdgeStudy(raws);const states={};
for(const id of ids){if(id===best.id)continue;const x=await input(id),status=x.ride?study.addRide(x.ride).status:x.status;states[status]=(states[status]??0)+1}
const ev=study.evaluate({terrain,explicitTerrain:true}),mask=study.corroborateProfile(profile,{explicit:true,evaluation:ev});
const blockMetres={};for(const b of mask.blocks){blockMetres[b.status]=(blockMetres[b.status]??0)+b.endM-b.startM}
const aggregate={schema:'R34J-private-holdout-v1',fitFiles:ids.length,eligibleBeforeHoldout:eligible,segmentsConsidered:segments,excludedFitCount:1,historyStates:states,routeDistanceM:profile.distanceM,profileKnownM:profile.blocks.reduce((n,b)=>n+(b.band!==null?b.endM-b.startM:0),0),selectionScoreM:best.score,observedEdges:ev.observedEdges,metresByReason:mask.metresByReason,blockMetres,gradeQualified:false,activationAuthorized:false,selectionOnlyBestMntExposure:true,independenceProven:false,routeReservationVerified:false};
await writeFile(resolve(out),JSON.stringify({aggregate,selectedFitSha256:best.id,segment:best.segment,sourceManifests:{mapSha,terrainSha:terrain.manifestSha,subsetSha:sha(await readFile(subsetPath))},mask},null,2),{mode:0o600,flag:'wx'});
console.log(JSON.stringify(aggregate));

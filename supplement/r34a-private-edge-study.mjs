// Private local CLI. NEVER publish output, input manifests, individual hash,
// routes, dates, locations or edge rows. Unknown FIT altitude source by default.
// Sources must originate from previously verified archive manifests.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyMapSetV4,sealMapSetV4} from '../coach-route-choice/policy-v4/map-set-v4.mjs';
import {digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {prepareGeoTiffTerrain} from '../coach-route-forecast/route-use-v4/geotiff.mjs';
import {preparePersonalEdgeStudy,pilot} from '../coach-altitude-evidence/r34/personal-edge-grade.mjs';
import {inspectEdgeFit} from '../coach-altitude-evidence/r34/fit-edge-input.mjs';
const [maps,fitDir,subsetPath,terrainDir,out]=process.argv.slice(2);
if(!maps||!fitDir||!subsetPath||!terrainDir||!out)throw Error('ARGS');
const sha=b=>createHash('sha256').update(b).digest('hex'),ck=(b,m)=>{if(!b)throw Error(m)};
const mapRaw=await readFile(join(maps,'manifest.json'),'utf8'),mapSha=await digestText(mapRaw);
const mv=await verifyMapSetV4(mapRaw,{expectedManifestSha:mapSha}),raws=[];
for(const r of mv.body.records){
 const raw=await readFile(join(maps,r.id+'.ccmap.json'),'utf8');ck(await digestText(raw)===r.rawSha256,'MAP-MEMBER-SHA');raws.push(raw)
}
ck(await sealMapSetV4(raws)===mapRaw,'MAP-SET-RECONSTRUCTION');
const terrainRaw=await readFile(join(terrainDir,'manifest.json'),'utf8'),terrain=await prepareGeoTiffTerrain(terrainRaw,id=>readFile(join(terrainDir,id)),{explicit:true,expectedManifestSha:await digestText(terrainRaw)});
const subset=JSON.parse(await readFile(subsetPath,'utf8')),ids=subset.sha256;
ck(Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length&&ids.every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)),'COHORT');
const files=(await readdir(fitDir)).filter(x=>x.endsWith('.fit')).sort();
ck(JSON.stringify(files)===JSON.stringify([...ids].sort().map(x=>x+'.fit')),'COHORT-INVENTORY');
const study=await preparePersonalEdgeStudy(raws);
const inputs=[],statusCounts={};const add=x=>statusCounts[x]=(statusCounts[x]??0)+1;
for(const id of ids){
 const raw=await readFile(join(fitDir,id+'.fit'));ck(sha(raw)===id,'FIT-HASH');
 try{
  const x=await inspectEdgeFit(new Uint8Array(raw),{explicit:true});
  if(!x.ride){add(x.status);inputs.push({id,status:x.status,kind:x.kind??null});continue}
  const a=study.addRide(x.ride);add(a.status);inputs.push({id,timingMode:x.timingMode,...a})
 }catch(e){add('READ-REFUSED');inputs.push({id,status:'READ-REFUSED',reason:e.message})}
}
const result=study.evaluate({terrain,explicitTerrain:true}),comparisons={},sumByStatus={},lengths={};
for(const r of result.rows){
 comparisons[r.fitMntStatus]=(comparisons[r.fitMntStatus]??0)+1;
 sumByStatus[r.status]=(sumByStatus[r.status]??0)+r.edge.lengthM;
 lengths[r.fitMntStatus]=(lengths[r.fitMntStatus]??0)+r.edge.lengthM;
}
const aggregate={schema:'R34A-private-subset-v1',fitFiles:ids.length,parentR33Files:subset.parentR33Files??null,exactSubsetDeclared:subset.exactSubset===true,maps:raws.length,terrainTiles:terrain.tiles,sourceStates:statusCounts,eligibleRides:result.eligibleRideCount,acceptedPairM:result.acceptedPairM,withinMapPairM:result.withinMapPairM,matchedPairM:result.matchedPairM,matchedShare:result.matchedShare,matchedWithinMapShare:result.matchedWithinMapShare,acceptedPasses:result.acceptedPasses,acceptedPassM:result.acceptedPassM,observedEdges:result.observedEdges,statusCounts:result.statusCounts,comparisonCounts:comparisons,edgeLengthByStatus:sumByStatus,edgeLengthByComparison:lengths,gradeQualified:false,allFitAltitudeProvenanceUnknown:true,activationAuthorized:false};
await writeFile(resolve(out),JSON.stringify({aggregate,policy:pilot,sourceManifests:{mapSha,terrainSha:terrain.manifestSha,subsetSha:sha(await readFile(subsetPath))},inputs,result},null,2),{mode:0o600,flag:'wx'});
console.log(JSON.stringify(aggregate));

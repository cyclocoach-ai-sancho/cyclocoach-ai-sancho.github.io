// Private location is an explicit CLI input, never a repository constant.
// Reuses the existing V4 departure generator and strict directional gate.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {makePackV4,rebuildV4FromPacks,verifyPackV4,digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4,installMapSetV4} from '../coach-route-choice/policy-v4/map-set-v4.mjs';
import {revisionKeyV4} from '../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {generateDepartureLoopsV4} from '../coach-route-choice/policy-v4/departure-loops-v4.mjs';
import {bindSelectedRouteWithSearchV4,selectedTraceDigestV4} from '../coach-route-forecast/session/r32q/source-binding.mjs';
import {prepareDirectionalCandidatesV4} from '../coach-route-forecast/session/r38/directional-candidates.mjs';
const [rawPath,packDir,out,streetName]=process.argv.slice(2);assert.ok(rawPath&&packDir&&out&&streetName);
await mkdir(out,{recursive:true});
const raw=JSON.parse(await readFile(rawPath,'utf8')),p=JSON.parse(await readFile(join(packDir,'receipt.json'),'utf8'));
const raws=await Promise.all(p.packStats.map(x=>readFile(join(packDir,x.id+'.json'),'utf8'))),{graph,source}=await rebuildV4FromPacks(raws,{includeSource:true});
assert.equal(raw.dataset,source.dataset);
const ways=source.ways.filter(w=>w.tags.name===streetName),ids=new Set(ways.map(w=>w.id));assert.equal(ways.length,1,'street identity ambiguous or unavailable');
const roots=[...new Set(ways.flatMap(w=>w.nodes))].filter(n=>graph.edges.some(e=>e.from===n&&!ids.has(e.wayId))).sort((a,b)=>a-b);
assert.ok(roots.length>0&&roots.length<=10);
const candidates=[],rootResults=[];
for(const [i,n] of roots.entries()){
 const r=generateDepartureLoopsV4(graph,{departureNode:n,minKm:6,maxKm:15,targetKm:10,maxWork:3200000,maxAccessWork:500000,limit:2});
 rootResults.push({root:i+1,status:r.reason,limited:r.loopSearchLimited??null,candidates:r.candidates.length});
 for(const c of r.candidates){
  const item={type:'trace',segments:[[c.edges[0].from,...c.edges.map(e=>e.to)].map(id=>{const n=graph.nodes.get(id);return {lat:n.lat,lon:n.lon,ele:null}})]};
  assert.equal(c.edges[0].from,n);assert.equal(c.edges.at(-1).to,n);
  candidates.push({root:i+1,...c,item});
 }
}
assert.ok(candidates.length);
const boxCovered=box=>{
 const [s,w,n,e]=box,xs=[w,e,...raw.boxes.flatMap(b=>[b[1],b[3]]).filter(x=>x>w&&x<e)].sort((a,b)=>a-b),ys=[s,n,...raw.boxes.flatMap(b=>[b[0],b[2]]).filter(y=>y>s&&y<n)].sort((a,b)=>a-b);
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){const x=(xs[i]+xs[i-1])/2,y=(ys[j]+ys[j-1])/2;if(!raw.boxes.some(b=>y>=b[0]&&y<=b[2]&&x>=b[1]&&x<=b[3]))return false}
 return true;
};
// Study selection only: minimize ordinary main-road distance, then closeness
// to the 10 km fixture target. Not a route prescription or exact address snap.
const chosen=candidates.slice().sort((a,b)=>a.mainRoadKm-b.mainRoadKm||Math.abs(a.distanceKm-10)-Math.abs(b.distanceKm-10)||a.root-b.root)[0];
const pts=chosen.item.segments[0],lat=pts.map(n=>n.lat),lon=pts.map(n=>n.lon);
const bbox=[Math.min(...lat)-.002,Math.min(...lon)-.003,Math.max(...lat)+.002,Math.max(...lon)+.003];
assert.ok(boxCovered(bbox),'envelope not fully within saved rectangles');
// Entire buffered envelope, all intersecting whole ways AND incident restrictions;
// no exclusion of any unresolved relation to obtain a better result.
const pack=await makePackV4(raw,bbox,{id:'departure-study',source:'Saved source; bounded descriptive departure envelope; no closure proof'});
const {graph:local}=await rebuildV4FromPacks([pack]);
const manifest=await sealMapSetV4([pack]),expectedManifestSha=await digestText(manifest);
const rows=new Map(),catalog={async install(raw){const {meta}=await verifyPackV4(raw),revision=await revisionKeyV4(meta);rows.set(revision+':'+meta.id,{raw});return {revision,id:meta.id,alreadyPresent:false}},async readPack(rev,id){return rows.get(rev+':'+id)??null}};
const installed=await installMapSetV4(catalog,manifest,async()=>pack,{expectedManifestSha,explicit:true}),expectedTraceSha=await selectedTraceDigestV4(chosen.item);
const options={catalog,manifest,expectedManifestSha,expectedRevision:installed.revision,item:chosen.item,expectedTraceSha,source:'generated',selectedEdges:chosen.edges,explicit:true};
const bound=await bindSelectedRouteWithSearchV4(options),direction=await prepareDirectionalCandidatesV4(options);
assert.equal(bound.status,'V4-TRACE-BOUND-CANDIDATE');assert.equal(bound.matched,true);assert.equal(bound.navigationAuthorized,false);
assert.equal(direction.navigationAuthorized,false);
if(local.summary.unresolved)assert.equal(direction.status,'RESTRICTIONS-UNRESOLVED');
const gpx='<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="CycloCoach AI — study" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Départ déclaré — observation candidate</name><trkseg>'+pts.map(n=>'<trkpt lat="'+n.lat+'" lon="'+n.lon+'"/>').join('')+'</trkseg></trk></gpx>';
await writeFile(join(out,'candidate.gpx'),gpx);await writeFile(join(out,'candidate-private.json'),JSON.stringify({item:chosen.item,selectedEdges:chosen.edges,manifest,expectedManifestSha,expectedRevision:installed.revision,expectedTraceSha,pack,source:'generated',navigationAuthorized:false},null,2));
const receipt={streetFound:true,streetWayCount:ways.length,rootCount:roots.length,rootResults,candidateCount:candidates.length,selected:{km:chosen.distanceKm,mainRoadKm:chosen.mainRoadKm,preferredLocalKm:chosen.preferredLocalKm,surfaceUnreportedKm:chosen.surfaceUnreportedKm,edgeCount:chosen.edges.length,pointCount:pts.length,boundTransitions:bound.transitionCount,closed:true,selectedFromStreetJunction:true,exactUserPositionKnown:false},envelopeCovered:true,packBytes:Buffer.byteLength(pack),relations:local.summary.relations,compiled:local.summary.compiled,unresolved:local.summary.unresolved,unresolvedReasons:local.summary.unresolvedReasons,binding:bound.status,directionStatus:direction.status,sourceClosureProven:false,navigationAuthorized:false,terrainValidated:false};
await writeFile(join(out,'receipt.json'),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));

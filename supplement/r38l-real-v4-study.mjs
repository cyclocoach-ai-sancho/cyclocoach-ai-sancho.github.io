// Private real-source V4 re-extraction study. No personal coordinates or route
// are written into the public repo. Run with an explicit private output dir.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {makePackV4,verifyPackV4,rebuildV4FromPacks,digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4,installMapSetV4} from '../coach-route-choice/policy-v4/map-set-v4.mjs';
import {revisionKeyV4} from '../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {generateLoopsV4} from '../coach-route-choice/policy-v4/loop-candidates-v4.mjs';
import {bindSelectedRouteWithSearchV4,selectedTraceDigestV4} from '../coach-route-forecast/session/r32q/source-binding.mjs';
import {prepareDirectionalCandidatesV4} from '../coach-route-forecast/session/r38/directional-candidates.mjs';
const [rawPath,receiptPath,outPath]=process.argv.slice(2);
assert.ok(rawPath&&receiptPath&&outPath);
const raw=JSON.parse(await readFile(rawPath,'utf8')),extraction=JSON.parse(await readFile(receiptPath,'utf8')),out=resolve(outPath);
assert.equal(raw.dataset,'osm-'+extraction.pbfSha256);assert.equal(raw.snapshot,extraction.snapshot);assert.equal(extraction.sourceClosureProven,false);
await mkdir(out,{recursive:true});
const raws=[],packStats=[];
for(let i=0;i<raw.boxes.length;i++){
 const id='r38l-c64-'+String(i+1).padStart(2,'0'),pack=await makePackV4(raw,raw.boxes[i],{id,source:'Local saved OSM PBF; bounded R38L descriptive study, incomplete outside scope'});
 const {meta}=await verifyPackV4(pack);
 await writeFile(join(out,id+'.json'),pack);raws.push(pack);
 const {graph,source}=await rebuildV4FromPacks([pack],{includeSource:true});
 packStats.push({id,bytes:meta.bytes,nodes:source.nodes.length,ways:source.ways.length,directedEdges:graph.edges.length,relations:graph.summary.relations,unresolved:graph.summary.unresolved});
}
const manifest=await sealMapSetV4(raws),manifestSha=await digestText(manifest);
await writeFile(join(out,'manifest.json'),manifest);
const merged=await rebuildV4FromPacks(raws,{includeSource:true});
function brief(g){const s=g.summary;return {nodes:g.nodes.size,ways:s.rawWays,edges:g.edges.length,restrictions:s.relations,compiled:s.compiled,unresolved:s.unresolved,constraintChecks:s.constraintChecks,sourceClosureProven:s.sourceClosureProven}}
const stats={schema:'R38L-private-real-V4-reproduction-v1',extraction,packCount:raws.length,packStats,encodedBytes:raws.reduce((n,x)=>n+Buffer.byteLength(x),0),manifestSha,graph:brief(merged.graph),tests:[]};
async function runRoute(rawPacks,tag,window=false){
 const {graph}=await rebuildV4FromPacks(rawPacks);
 const loops=generateLoopsV4(graph,{minKm:window?2:6,maxKm:window?15:32,targetKm:window?6:20,maxWork:3200000,maxCandidates:5000,limit:2});
 if(!loops.candidates.length)return {tag,status:'NO-LOOP',summary:brief(graph),work:loops.summary};
 const chosen=loops.candidates[0],edges=chosen.edges;
 const item={type:'trace',segments:[[edges[0].from,...edges.map(e=>e.to)].map(id=>{const n=graph.nodes.get(id);return {lat:n.lat,lon:n.lon,ele:null}})]};
 const man=await sealMapSetV4(rawPacks),expectedManifestSha=await digestText(man),expectedTraceSha=await selectedTraceDigestV4(item);
 const rows=new Map(),catalog={async install(raw){const {meta}=await verifyPackV4(raw),revision=await revisionKeyV4(meta),key=revision+':'+meta.id;const alreadyPresent=rows.has(key);rows.set(key,{raw});return {revision,id:meta.id,alreadyPresent}},async readPack(rev,id){return rows.get(rev+':'+id)??null}};
 const map=new Map();for(const pack of rawPacks){const {meta}=await verifyPackV4(pack);map.set(meta.id,pack)}
 const installed=await installMapSetV4(catalog,man,async id=>map.get(id),{expectedManifestSha,explicit:true});
 const opts={catalog,manifest:man,expectedManifestSha,expectedRevision:installed.revision,item,expectedTraceSha,source:'generated',selectedEdges:edges,explicit:true};
 const binding=await bindSelectedRouteWithSearchV4(opts);
 const direction=await prepareDirectionalCandidatesV4(opts);
 assert.equal(binding.navigationAuthorized,false);assert.equal(direction.navigationAuthorized,false);
 // Candidate only; no motion or navigation is executed.
 const receipt={tag,status:'LOOP-STUDY',distanceKm:chosen.distanceKm,pointCount:item.segments[0].length,edgeCount:edges.length,binding:binding.status,bound:binding.matched,transitionCount:binding.transitionCount,manoeuvreStatus:direction.status,manoeuvreCandidates:direction.candidates.length,ambiguous:direction.ambiguous??null,summary:brief(graph),navigationAuthorized:false,terrainValidated:false};
 await writeFile(join(out,'study-'+tag+'.json'),JSON.stringify({item,edges,manifest:man,expectedManifestSha,expectedRevision:installed.revision,expectedTraceSha,direction},null,2));
 return receipt;
}
stats.tests.push(await runRoute(raws,'union'));
// If the union's strict manoeuvre gate refuses unresolved relations, attempt
// only one predeclared clean sub-window in the same source, not a bypass.
const clean=packStats.map((x,i)=>({x,i})).filter(({x})=>x.unresolved===0&&x.directedEdges>0);
// The short closed-loop criterion (2–15 km, target 6) is distinct from
// the union's road test, only for local manoeuvre engine verification.
if(stats.tests[0].manoeuvreStatus!=='CANDIDATES-ONLY')for(const {i} of clean)stats.tests.push(await runRoute([raws[i]],'clean-window-'+(i+1),true));
await writeFile(join(out,'receipt.json'),JSON.stringify(stats,null,2));
console.log(JSON.stringify({packCount:stats.packCount,encodedBytes:stats.encodedBytes,graph:stats.graph,packStats:packStats.map(({nodes,ways,directedEdges,relations,unresolved,bytes})=>({nodes,ways,directedEdges,relations,unresolved,bytes})),tests:stats.tests.map(({tag,status,distanceKm,pointCount,binding,bound,transitionCount,manoeuvreStatus,manoeuvreCandidates,summary})=>({tag,status,distanceKm,pointCount,binding,bound,transitionCount,manoeuvreStatus,manoeuvreCandidates,summary})),navigationAuthorized:false}));

// Local-only pilot graph audit; report is aggregate, with no route geometry or identifiers.
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {buildSourceRoadGraph} from '../coach-route-choice/policy-v4/source-graph-v4.mjs';
import {metres} from '../coach-route-weather/legacy/gpx.mjs';
import {surfaceCategory,generateSurfacePreferredLoopsV4,newExclusionLedger,updateExclusion,applyPersonalExclusions,rankSurfaceCandidatesV4} from '../coach-route-choice/policy-v4/surface-preference-v1.mjs';
const [input,priorPath,out]=process.argv.slice(2);if(!input||!priorPath||!out)throw Error('ARGS');
const raw=await readFile(input),source=JSON.parse(raw),prior=JSON.parse(await readFile(priorPath,'utf8'));if(createHash('sha256').update(raw).digest('hex')!==prior.sourceSha256)throw Error('SOURCE');
const graph=buildSourceRoadGraph(source);if(graph.edges.length!==prior.summary.v4DirectedEdges)throw Error('GRAPH');
const physical=new Map(),lengths={},counts={},directed={};
for(const e of graph.edges){const key=e.wayId+':'+Math.min(e.from,e.to)+':'+Math.max(e.from,e.to),c=surfaceCategory(e),d=metres(graph.nodes.get(e.from),graph.nodes.get(e.to));directed[c]=(directed[c]??0)+1;
 const old=physical.get(key);if(old&&old.c!==c)throw Error('SURFACE-CONFLICT');if(!old){physical.set(key,{c,d});lengths[c]=(lengths[c]??0)+d;counts[c]=(counts[c]??0)+1}}
const opts={minKm:10,maxKm:40,targetKm:25,limit:20,maxOverlap:1,maxWorkPerPass:3000000,rootWaypoints:false};
const r=generateSurfacePreferredLoopsV4(graph,opts),pool=r.candidates,byCap={};
for(const cap of [100,50,25,10,0]){
 const v=rankSurfaceCandidatesV4(graph,pool,{maxUnreportedPercent:cap,targetKm:opts.targetKm,limit:20,maxOverlap:1});byCap[cap]={candidates:v.candidates.length,counts:v.counts,minUnreportedPercent:v.candidates.length?Math.min(...v.candidates.map(c=>c.surface.unreportedPercent)):null,maxUnreportedPercent:v.candidates.length?Math.max(...v.candidates.map(c=>c.surface.unreportedPercent)):null};
}
let syntheticExclusion=null;
if(pool.length){
 const edge=pool[0].edges[0],ledger=updateExclusion(graph,newExclusionLedger(graph),{edge,reason:'UNSUITABLE-ROAD',userConfirmed:true,expectedRevision:0}),overlay=applyPersonalExclusions(graph,ledger),v=rankSurfaceCandidatesV4(graph,pool,{ledger,targetKm:opts.targetKm,limit:20,maxOverlap:1});
 syntheticExclusion={testOnly:true,persisted:false,overlayDirectedEdges:overlay.edges.length,excludedCandidates:v.counts['PERSONAL-EXCLUSION']??0,remainingCandidates:v.candidates.length};if(!syntheticExclusion.excludedCandidates)throw Error('EXCLUSION-TEST')
}
const report={schema:'R31E-private-surface-preferences-v1',exactSourceHashReproduced:true,graphDirectedEdges:graph.edges.length,physicalSegments:physical.size,physicalMByCategory:lengths,physicalSegmentsByCategory:counts,directedEdgesByCategory:directed,search:{rangeKm:[10,40],targetKm:25,passes:r.passes,candidatePool:pool.length,limitedSearch:true,actualDepartureKnown:false,byCap},syntheticExclusion,fieldSurfaceProven:false,navigationAuthorized:false,activationAuthorized:false};
await writeFile(out,JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify(report));

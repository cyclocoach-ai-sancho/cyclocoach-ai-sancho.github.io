// Private raw source is supplied locally. Output contains aggregates only.
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {buildSourceRoadGraph} from '../coach-route-choice/policy-v4/source-graph-v4.mjs';
import {auditLongSurfaces} from '../coach-route-choice/policy-v4/long-surface-audit-v1.mjs';
const [input,priorPath,out]=process.argv.slice(2);if(!input||!priorPath||!out)throw Error('ARGS');
const raw=await readFile(input),prior=JSON.parse(await readFile(priorPath,'utf8')),sourceSha256=createHash('sha256').update(raw).digest('hex');
if(sourceSha256!==prior.sourceSha256)throw Error('SOURCE');
const graph=buildSourceRoadGraph(JSON.parse(raw));if(graph.edges.length!==prior.summary.v4DirectedEdges)throw Error('GRAPH');
const report={...auditLongSurfaces(graph,{onProgress:p=>console.error(JSON.stringify(p))}),sourceSha256,sourceHashReproduced:true,priorGraphEdgesReproduced:true};
await writeFile(out,JSON.stringify(report,null,2)+'\n',{mode:0o600});console.log(JSON.stringify({graph:report.graphDirectedEdges,rows:report.rows.map(r=>({rangeKm:r.rangeKm,pool:r.combined.pool,caps:Object.fromEntries(report.caps.map(c=>[c,r.combined.byCap[c].eligible])),minDistanceKm:r.combined.minDistanceKm,maxDistanceKm:r.combined.maxDistanceKm,minUnreportedPercent:r.combined.minUnreportedPercent,maxUnreportedPercent:r.combined.maxUnreportedPercent})),bounds:report.bounds}));

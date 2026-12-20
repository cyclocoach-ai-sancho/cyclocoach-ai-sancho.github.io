// Explicit local-only CLI. It reads a prepared common raw source and private
// historical rides, and writes aggregate lengths only. Never publish inputs.
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {createPairedGraphCoverage,STATUSES} from '../coach-route-road-review/paired-graph-coverage-v1.mjs';
const [sourcePath,ridesPath,priorPath,priorZonePath,priorGraphPath,outPath]=process.argv.slice(2);
if(![sourcePath,ridesPath,priorPath,priorZonePath,priorGraphPath,outPath].every(Boolean))throw Error('ARGS');
const raw=await readFile(sourcePath),source=JSON.parse(raw),data=JSON.parse(await readFile(ridesPath,'utf8')),prior=JSON.parse(await readFile(priorPath,'utf8')),priorZone=JSON.parse(await readFile(priorZonePath,'utf8')),priorGraph=JSON.parse(await readFile(priorGraphPath,'utf8'));
if(data.summary.roadQualifiedRides!==prior.sourceInventory.roadQualifiedRides||data.rides.length!==prior.sourceInventory.roadQualifiedRides||data.summary.roadDistinctStart!==prior.sourceInventory.roadDistinctStart||Math.abs(data.summary.roadObservedKm-prior.sourceInventory.roadObservedKm)>1e-8||source.dataset!==prior.sourceDataset)throw Error('HISTORY-BASELINE-DIVERGENT');
const audit=createPairedGraphCoverage(source);if(audit.summary.v3DirectedEdges!==priorGraph.old.directedEdges||audit.summary.v4DirectedEdges!==priorGraph.next.directedEdges)throw Error('GRAPH-BASELINE-DIVERGENT');
const zero=()=>Object.fromEntries(STATUSES.map(k=>[k,0])),total={samples:0,sampledM:0,insideM:0,outsideM:0,unqualifiedPairM:0,unknownProjectionPairs:0,v3:zero(),v4:zero(),pairedM:{}};const lengths=[];
for(const r of data.rides){
 if(r.type!=='road')throw Error('NOT-ROAD');
 const a=audit.inspectRide(r.segments);lengths.push(a.sampledM);for(const k of ['samples','sampledM','insideM','outsideM','unqualifiedPairM','unknownProjectionPairs'])total[k]+=a[k];
 for(const p of ['v3','v4','pairedM'])for(const [k,v] of Object.entries(a[p]))total[p][k]=(total[p][k]??0)+v;
}
const oldLengths=prior.routeStats.map(r=>r.sampledM).sort((a,b)=>a-b);lengths.sort((a,b)=>a-b);
if(lengths.length!==oldLengths.length||lengths.some((v,i)=>Math.abs(v-oldLengths[i])>1e-6)||total.samples!==prior.total.samples||Math.abs(total.sampledM-prior.total.sampledM)>1e-5||Math.abs(total.insideM-priorZone.total.insideM)>1e-5)throw Error('DENOMINATOR-DIVERGENT');
for(const m of [total.v3,total.v4,total.pairedM])if(Math.abs(Object.values(m).reduce((a,b)=>a+b,0)-total.sampledM)>1e-4)throw Error('TOTAL');
const report={schema:'R31A-private-paired-graph-report-v1',summary:audit.summary,rides:data.rides.length,sourceSha256:createHash('sha256').update(raw).digest('hex'),priorSampleCountReproduced:true,priorLengthDistributionReproduced:true,priorCommonFootprintReproduced:true,exactHistoricFileSetProven:false,alternateFileCountDelta:data.summary.duplicateAlternates-prior.sourceInventory.duplicateAlternates,total,activationAuthorized:false,navigationAuthorized:false};
await writeFile(outPath,JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify({rides:report.rides,summary:report.summary,total,alternateFileCountDelta:report.alternateFileCountDelta}));

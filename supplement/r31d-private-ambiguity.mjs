// Local-only historical ambiguity diagnostic using previous verified source tiles.
// Private observations may include road identifiers and coordinates; output is aggregate only.
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {join} from 'node:path';import {createReadStream} from 'node:fs';
import {prepareTimedPair,observationTile,buildHistoryIndex} from '../coach-route-road-review/historical-practicability-v1.mjs';
import {observeAmbiguity,resolveAmbiguousRuns,createV4AmbiguityIndex,ambiguityPolicy} from '../coach-route-road-review/ambiguity-continuity-v1.mjs';
const [rawExtract,sourcePath,ridesPath,priorSourcePath,priorGraphPath,priorExtractPath,tileDir,outPath]=process.argv.slice(2);if(![rawExtract,sourcePath,ridesPath,priorSourcePath,priorGraphPath,priorExtractPath,tileDir,outPath].every(Boolean))throw Error('ARGS');
const raw=await readFile(sourcePath),source=JSON.parse(raw),data=JSON.parse(await readFile(ridesPath,'utf8')),priorSource=JSON.parse(await readFile(priorSourcePath,'utf8')),priorGraph=JSON.parse(await readFile(priorGraphPath,'utf8')),priorExtract=JSON.parse(await readFile(priorExtractPath,'utf8'));
const hash=createHash('sha256');for await(const b of createReadStream(rawExtract))hash.update(b);if(hash.digest('hex')!==priorExtract.geojsonSha||createHash('sha256').update(raw).digest('hex')!==priorGraph.sourceSha256)throw Error('SOURCE');
const graph=createV4AmbiguityIndex(source);if(graph.arcs!==priorGraph.summary.v4DirectedEdges)throw Error('GRAPH');
const tiles=new Map(),seq=[],v4=[],statusSource={},statusGraph={},add=(o,k,d)=>o[k]=(o[k]??0)+d;
let samples=0,sampledM=0;
function breakSequence(){if(seq.length&&seq[seq.length-1]!==null){seq.push(null);v4.push(null)}}
for(const r of data.rides){
 if(r.type!=='road')throw Error('RIDE');
 for(const seg of r.segments){
  breakSequence();
  for(let i=1;i<seg.length;i++){
   const a=seg[i-1],b=seg[i],p=prepareTimedPair(a,b);
   if(p.status!=='SAMPLED'){breakSequence();continue}
   for(const [j,s] of p.samples.entries()){
    const f=(j+.5)/p.samples.length,k=observationTile(s.a,s.b),batch=tiles.get(k)??[],index=seq.length,d=p.lengthM/p.samples.length;
    batch.push([index,s,d]);tiles.set(k,batch);seq.push(undefined);samples++;sampledM+=d;
    if(graph.covers(a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f)){
     const q=observeAmbiguity(graph.index,s,{graph:true});q.lengthM=d;v4.push(q);add(statusGraph,q.status,d);
    }else{v4.push(null);add(statusGraph,'OUTSIDE-COMMON-PACKS',d)}
   }
  }
 }
}
if(samples!==priorGraph.total.samples||Math.abs(sampledM-priorGraph.total.sampledM)>1e-4||data.rides.length!==priorGraph.rides)throw Error('HISTORY');
for(const [k,v] of Object.entries(priorGraph.total.v4))if(Math.abs((statusGraph[k]??0)-v)>1e-4)throw Error('GRAPH-STATUS');
const g=resolveAmbiguousRuns(v4,{transition:graph.transition});v4.length=0;
let done=0;
for(const [k,batch] of tiles){
 let rows=[];try{const raw=await readFile(join(tileDir,k+'.jsonl'),'utf8');rows=raw.trim().split('\n').filter(Boolean).map(JSON.parse)}catch(e){if(e.code!=='ENOENT')throw e}
 const idx=buildHistoryIndex(rows);
 for(const [i,s,d] of batch){const q=observeAmbiguity(idx,s);q.lengthM=d;seq[i]=q;add(statusSource,q.status,d)}
 tiles.delete(k);if(++done%20===0)console.log(JSON.stringify({tilesProcessed:done}));
}
for(const [k,v] of Object.entries(priorSource.total.statusM))if(Math.abs((statusSource[k]??0)-v)>1e-4)throw Error('SOURCE-STATUS');
if(seq.some(x=>x===undefined))throw Error('MISSING-SAMPLE');
const s=resolveAmbiguousRuns(seq);
for(const [x,expected] of [[s,statusSource.AMBIGUOUS],[g,statusGraph.AMBIGUOUS]]){
 if(Math.abs(x.baselineAmbiguousM-expected)>1e-4||Math.abs(x.suggestedM+x.unresolvedM-expected)>1e-4||[x.byCategory,x.byOutcome,x.joint].some(m=>Math.abs(Object.values(m).reduce((a,b)=>a+b,0)-expected)>1e-4))throw Error('PARTITION');
}
const report={schema:'R31D-private-ambiguity-v1',rides:data.rides.length,samples,sampledM,policy:ambiguityPolicy,exactSourceExtractHashReproduced:true,exactGraphExtractHashReproduced:true,sourceBaselineReproduced:true,graphBaselineReproduced:true,reusedPrivateTiles:true,source:s,graphV4:g,roadIdentityProven:false,navigationAuthorized:false,activationAuthorized:false};
await writeFile(outPath,JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify({source:s,graphV4:g}));

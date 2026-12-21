// Local-only historical holdout. The report never contains coordinates, ride IDs,
// dates or way identities. Inputs are authenticated against R32E and R31A manifests.
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {prepareTimedPair} from '../coach-route-road-review/historical-practicability-v1.mjs';
import {observeAmbiguity,createV4AmbiguityIndex} from '../coach-route-road-review/ambiguity-continuity-v1.mjs';
import {createMaskAudit} from '../coach-route-road-review/ambiguity-mask-audit-v1.mjs';
import {inverse} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const [sourcePath,ridesPath,priorPath,manifestPath,protocolPath,out]=process.argv.slice(2);
if(![sourcePath,ridesPath,priorPath,manifestPath,protocolPath,out].every(Boolean))throw Error('ARGS');
const sha=b=>createHash('sha256').update(b).digest('hex'),raw=await readFile(sourcePath),rideRaw=await readFile(ridesPath),protocol=await readFile(protocolPath);
const source=JSON.parse(raw),data=JSON.parse(rideRaw),prior=JSON.parse(await readFile(priorPath,'utf8')),manifest=JSON.parse(await readFile(manifestPath,'utf8'));
if(sha(raw)!==prior.sourceSha256||sha(rideRaw)!==manifest.historyRepresentativesSHA256||data.rides.length!==prior.rides)throw Error('BASELINE');
const g=createV4AmbiguityIndex(source);if(g.arcs!==prior.summary.v4DirectedEdges)throw Error('GRAPH');
const covers=s=>{try{const {lat,lon}=inverse((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2);return g.covers(lat,lon)}catch{return false}};
const audit=createMaskAudit({observe:s=>observeAmbiguity(g.index,s,{graph:true}),transition:g.transition,covers});
const statusM={},statusSamples={},add=(o,k,n)=>o[k]=(o[k]??0)+n;let sampleCount=0,sampledM=0,insideSamples=0,ridesWithQualifiedWindows=0,ridesWithMaskedAmbiguity=0,done=0;
for(const r of data.rides){
 if(r.type!=='road')throw Error('RIDE');let qualified=false,ambiguous=false;
 for(const seg of r.segments){
  audit.breakSequence();
  for(let i=1;i<seg.length;i++){
   const a=seg[i-1],b=seg[i],p=prepareTimedPair(a,b);
   if(p.status!=='SAMPLED'){audit.breakSequence();continue}
   for(const [j,s] of p.samples.entries()){
    const f=(j+.5)/p.samples.length,d=p.lengthM/p.samples.length;sampleCount++;sampledM+=d;
    if(g.covers(a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f)){
     const q=observeAmbiguity(g.index,s,{graph:true});q.lengthM=d;insideSamples++;add(statusM,q.status,d);add(statusSamples,q.status,1);
     const z=audit.push(s,q);if(z?.qualified)qualified=true;if(z?.ambiguous)ambiguous=true;
    }else{audit.breakSequence();add(statusM,'OUTSIDE-COMMON-PACKS',d);add(statusSamples,'OUTSIDE-COMMON-PACKS',1)}
   }
  }
 }
 audit.breakSequence();if(qualified)ridesWithQualifiedWindows++;if(ambiguous)ridesWithMaskedAmbiguity++;
 if(++done%20===0)console.error(JSON.stringify({ridesProcessed:done}));
}
if(sampleCount!==prior.total.samples||Math.abs(sampledM-prior.total.sampledM)>1e-4)throw Error('BASELINE-SAMPLES');
for(const [k,v] of Object.entries(prior.total.v4))if(Math.abs((statusM[k]??0)-v)>1e-4)throw Error('BASELINE-STATUS');
if(Object.keys(statusM).some(k=>!Object.hasOwn(prior.total.v4,k)))throw Error('BASELINE-STATUS-EXTRA');
const result=audit.result();if(result.windowsConsidered*result.policy.windowSamples+result.partialSamples!==insideSamples)throw Error('WINDOW-DENOMINATOR');
const report={...result,sourceSha256:sha(raw),historyRepresentativesSha256:sha(rideRaw),frozenProtocolSha256:sha(protocol),priorGraphStatusReproduced:true,priorSampleCountReproduced:true,rides:data.rides.length,ridesWithQualifiedWindows,ridesWithMaskedAmbiguity,baselineSamples:sampleCount,baselineInsideSamples:insideSamples,baselineSampledM:sampledM,baselineStatusM:statusM,baselineStatusSamples:statusSamples,allOriginalRoadIdentityProven:false,sourceUniverse:'V4-pilot-only'};
await writeFile(out,JSON.stringify(report,null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({windows:result.windowsConsidered,qualified:result.windowsQualified,ambiguousSamples:result.ambiguousSamples,suggested:result.ambiguousSuggested,agreed:result.ambiguousAgreed,disagreed:result.ambiguousDisagreed,abstained:result.ambiguousAbstained,byCategory:result.byCategory,uniqueMaskedDisagreed:result.uniqueMaskedDisagreed,ridesWithQualifiedWindows,ridesWithMaskedAmbiguity}));

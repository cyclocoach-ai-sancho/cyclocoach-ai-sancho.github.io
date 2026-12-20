// Explicit private local pipeline. Raw traces and tile extracts are scratch-only.
// Output contains lengths by diagnostic category; no coordinates, dates or IDs.
import {readFile,mkdir,writeFile} from 'node:fs/promises';import {createReadStream,appendFileSync} from 'node:fs';import {createInterface} from 'node:readline';import {createHash} from 'node:crypto';import {join} from 'node:path';
import {projectSourceWay,observationTile,buildHistoryIndex,prepareTimedPair} from '../coach-route-road-review/historical-practicability-v1.mjs';
import {sourceSegmentDiagnosticTiles,classifySourceAbsence} from '../coach-route-road-review/source-absence-v1.mjs';
const [sourcePath,ridesPath,priorPath,mapPath,priorZonePath,work,outPath]=process.argv.slice(2);if(![sourcePath,ridesPath,priorPath,mapPath,priorZonePath,work,outPath].every(Boolean))throw Error('ARGS');
const prior=JSON.parse(await readFile(priorPath,'utf8')),common=JSON.parse(await readFile(mapPath,'utf8')),priorZone=JSON.parse(await readFile(priorZonePath,'utf8')),data=JSON.parse(await readFile(ridesPath,'utf8'));if(data.rides.length!==prior.sourceInventory.roadQualifiedRides||common.dataset!==prior.sourceDataset)throw Error('BASELINE');
await mkdir(work,{recursive:false});const tiles=new Map(),add=(o,k,d)=>o[k]=(o[k]??0)+d,scope=(lat,lon)=>common.boxes.some(([s,w,n,e])=>lat>=s&&lat<=n&&lon>=w&&lon<=e);
const total={samples:0,sampledM:0,unqualifiedPairM:0,unknownProjectionPairs:0,statusM:{},absencePackM:{},absenceEnvelopeM:{},absenceProximityM:{},absenceJointM:{},sourceTagReasonByPackM:{}};
const lengths=[];
for(const r of data.rides){
 if(r.type!=='road')throw Error('RIDE');let rideLength=0;
 for(const seg of r.segments)for(let k=1;k<seg.length;k++){
  const a=seg[k-1],b=seg[k],p=prepareTimedPair(a,b);
  if(p.status==='PAIR-UNQUALIFIED'){total.unqualifiedPairM+=p.lengthM;continue}if(p.status==='PROJECTION-UNKNOWN'){total.unknownProjectionPairs++;continue}if(p.status!=='SAMPLED')continue;
  rideLength+=p.lengthM;total.sampledM+=p.lengthM;
  for(const [j,s] of p.samples.entries()){const f=(j+.5)/p.samples.length,k=observationTile(s.a,s.b),l=tiles.get(k)??[],inside=scope(a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f);l.push([inside,...s.a,...s.b]);tiles.set(k,l);total.samples++}
 }lengths.push(rideLength);
}
const oldLengths=prior.routeStats.map(r=>r.sampledM).sort((a,b)=>a-b);lengths.sort((a,b)=>a-b);if(lengths.some((v,i)=>Math.abs(v-oldLengths[i])>1e-6)||total.samples!==prior.total.samples||Math.abs(total.sampledM-prior.total.sampledM)>1e-5)throw Error('DENOMINATOR');
let features=0,segments=0;const digest=createHash('sha256'),stream=createReadStream(sourcePath),env=[Infinity,Infinity,-Infinity,-Infinity];stream.on('data',x=>digest.update(x));const buf=new Map();
function flush(k){const a=buf.get(k);if(a?.length){appendFileSync(join(work,k+'.jsonl'),a.join('\n')+'\n',{mode:0o600});a.length=0}}
for await(const line of createInterface({input:stream,crlfDelay:Infinity})){if(!line.trim())continue;const feature=JSON.parse(line.replace(/^\x1e/,''));features++;for(const e of projectSourceWay(feature,common.dataset)){segments++;for(const p of [e.a,e.b]){env[0]=Math.min(env[0],p[0]);env[1]=Math.min(env[1],p[1]);env[2]=Math.max(env[2],p[0]);env[3]=Math.max(env[3],p[1])}const ks=sourceSegmentDiagnosticTiles(e).filter(k=>tiles.has(k));if(!ks.length)continue;const s=JSON.stringify(e);for(const k of ks){const a=buf.get(k)??[];a.push(s);buf.set(k,a);if(a.length>=1000)flush(k)}}}
for(const k of buf.keys())flush(k);const hash=digest.digest('hex');if(hash!==prior.geojsonSha||features!==prior.features||segments!==prior.segments)throw Error('SOURCE-EXTRACTION-DIVERGENT');
let n=0;
for(const [k,samples] of tiles){let rows=[];try{const raw=await readFile(join(work,k+'.jsonl'),'utf8');rows=raw.trim().split('\n').filter(Boolean).map(JSON.parse)}catch(e){if(e.code!=='ENOENT')throw e}const idx=buildHistoryIndex(rows);
 for(const [inside,ax,ay,bx,by] of samples){const r=classifySourceAbsence(idx,{a:[ax,ay],b:[bx,by]},{insidePacks:inside,sourceEnvelope:env});add(total.statusM,r.status,r.lengthM);
  if(r.tagReason)add(total.sourceTagReasonByPackM,r.packScope+'|'+r.tagReason,r.lengthM);
  if(!r.absenceDetail)continue;const {envelopeScope,proximity}=r.absenceDetail;add(total.absencePackM,r.packScope,r.lengthM);add(total.absenceEnvelopeM,envelopeScope,r.lengthM);add(total.absenceProximityM,proximity,r.lengthM);add(total.absenceJointM,[r.packScope,envelopeScope,proximity].join('|'),r.lengthM);
 }
 if(++n%20===0)console.log(JSON.stringify({tilesProcessed:n,tiles:tiles.size}));
}
for(const [k,v] of Object.entries(prior.total.statusM))if(Math.abs((total.statusM[k]??0)-v)>1e-4)throw Error('STRICT-REPRODUCTION');
const absent=total.statusM['NO-SOURCE-CANDIDATE'];for(const m of [total.absencePackM,total.absenceEnvelopeM,total.absenceProximityM,total.absenceJointM])if(Math.abs(Object.values(m).reduce((a,b)=>a+b,0)-absent)>1e-4)throw Error('PARTITION');
if(Math.abs(total.absencePackM['INSIDE-PACKS']-priorZone.total.byStatusM['NO-SOURCE-CANDIDATE'])>1e-4)throw Error('PACK-REPRODUCTION');
const report={schema:'R31B-private-source-absence-v1',exactExtractShaReproduced:true,strictSourceStatusesReproduced:true,commonPackAbsenceReproduced:true,rides:data.rides.length,features,segments,tiles:tiles.size,total,sourceEnvelopeIsNotCoveragePolygon:true,rawSourceAbsencePrecedesRoadFilter:true,gpsNoiseProven:false,automaticInclusionAuthorized:false,navigationAuthorized:false,activationAuthorized:false};
await writeFile(outPath,JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify({samples:total.samples,absencePackM:total.absencePackM,absenceEnvelopeM:total.absenceEnvelopeM,absenceProximityM:total.absenceProximityM,absenceJointM:total.absenceJointM}));

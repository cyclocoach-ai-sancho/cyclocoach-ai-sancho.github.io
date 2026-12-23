// Private exact-trace study; never loaded by application/bank. No publication
// of events, coordinates, road identities, or user route fingerprints.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {rebuildV4FromPacks,canonicalV4,digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {bindSelectedRouteWithSearchV4} from '../coach-route-forecast/session/r32q/source-binding.mjs';
import {prepareDirectionalCandidatesV4} from '../coach-route-forecast/session/r38/directional-candidates.mjs';
import {analyzeJunctions,priority} from '../coach-route-forecast/session/r38/legacy/h6g3g6c45-manoeuvres.mjs';
import {metres} from '../coach-route-weather/legacy/gpx.mjs';
import {buildTrace} from '../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {verifyQuarantine,classifyStudyCandidate} from './r38r-quarantine-study-lib.mjs';
import {expected} from './voice/catalogue.mjs';
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const [input,out]=process.argv.slice(2);assert.ok(input&&out);await mkdir(out,{recursive:true});
const d=JSON.parse(await readFile(input,'utf8')),records=JSON.parse(d.manifest).body.records;assert.equal(records.length,1);
const opts={...d,explicit:true,catalog:{readPack:async(rev,id)=>rev===d.expectedRevision&&id===records[0].id?{raw:d.pack}:null}};
const bound=await bindSelectedRouteWithSearchV4(opts),strict=await prepareDirectionalCandidatesV4(opts);assert.equal(bound.status,'V4-TRACE-BOUND-CANDIDATE');assert.equal(bound.transitionCount,d.selectedEdges.length-1);assert.equal(strict.status,'RESTRICTIONS-UNRESOLVED');assert.deepEqual(strict.candidates,[]);
const {source,graph}=await rebuildV4FromPacks([d.pack],{includeSource:true}),certificate=verifyQuarantine(source,graph,d.selectedEdges);assert.ok(certificate.unresolved>0);
const p=d.item.segments[0],gdal=spawnSync('gdaltransform',['-s_srs','EPSG:4326','-t_srs','EPSG:2154'],{input:p.map(p=>p.lon+' '+p.lat).join('\n')+'\n',encoding:'utf8'});assert.equal(gdal.status,0);const xy=gdal.stdout.trim().split('\n').map(l=>l.trim().split(/\s+/).slice(0,2).map(Number));assert.equal(xy.length,p.length);
const projectionDeltaM=Math.max(...p.map((n,i)=>{const a=forward(n.lat,n.lon);return Math.hypot(a[0]-xy[i][0],a[1]-xy[i][1])}));assert.ok(projectionDeltaM<1);
const cum=[0];for(let i=1;i<xy.length;i++)cum.push(cum.at(-1)+Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]));
const origin=p[0],rad=Math.PI/180,R=6371000,local=n=>[(n.lon-origin.lon)*R*rad*Math.cos(origin.lat*rad),(origin.lat-n.lat)*R*rad],m={origin,edges:[],km:0};
const trace=buildTrace(d.item);assert.ok(Math.abs(trace.total-cum.at(-1))<1);const index=new Map(trace.segments.map(s=>[s.i,s]));for(let i=1;i<p.length;i++){const k=metres(p[i-1],p[i])/1000;assert.ok(k>1e-8&&index.has(i-1));m.edges.push({a:local(p[i-1]),b:local(p[i]),k0:m.km,k1:m.km+k,i:i-1});m.km+=k}
const along=k=>{const e=m.edges.find(e=>e.k0<=k&&k<=e.k1),s=e&&index.get(e.i);return s?s.start+(k-e.k0)/(e.k1-e.k0)*s.len:null};
const node=new Map(source.nodes.map(n=>[n.id,n])),ways=source.ways.map(w=>({...w,geometry:w.nodes.map(id=>{const n=node.get(id);assert.ok(n);return {lat:n.lat,lon:n.lon}})}));
const old=analyzeJunctions(m,{elements:ways});assert.equal(old.state,'analyse_locale');
const classified=old.events.map(e=>{const startM=along(e.km),endM=along(e.endKm??e.km);assert.ok(Number.isFinite(startM)&&Number.isFinite(endM)&&endM>=startM);const c={id:e.id,type:e.type,side:e.side,exit:e.exit,startM,endM,qualified:false};return {...c,status:classifyStudyCandidate({candidate:c,xy,cum,edges:d.selectedEdges,graph,risk:certificate.risk})}});
const kept=classified.filter(c=>c.status==='STUDY-CORROBORATED'),catalog=new Map(expected.map(x=>[x.text,x.id])),seen=new Set(),plan={events:kept.map(e=>({...e,km:e.startM/1000,endKm:e.endM/1000}))},intents=[];
// Ideal chainage clock alone, independent of GPS. Existing C45 priority at
// 20 km/h; not the R38M live-fix replay. Only measure planned intent eligibility.
for(let progressM=0;progressM<cum.at(-1);progressM+=20/3.6*2){const next=plan.events.find(e=>e.km*1000>=progressM),distance=next?next.km*1000-progressM:Infinity;const p=priority(plan,{etat:'roule',km:progressM/1000},seen,{enabled:distance>=8&&distance<=150,busy:false});if(p.road){assert.ok(catalog.has(p.road.text));assert.ok(!seen.has(p.road.id));seen.add(p.road.id);intents.push({id:p.road.id,clip:catalog.get(p.road.text),distanceM:Math.round(distance)});}}
const counts=Object.fromEntries([...new Set(classified.map(x=>x.status))].map(s=>[s,classified.filter(x=>x.status===s).length]));
const result={schema:'R38R-private-study-v1',strictStatus:strict.status,strictCandidates:0,unresolved:certificate.unresolved,allQuarantined:certificate.allQuarantined,exactTransitions:bound.transitionCount,projectionDeltaM,geometricCandidates:classified.length,classifications:counts,ambiguous:old.ambiguous,roundaboutsRejected:old.roundaboutsRejected,studyIntents:intents.length,approaches:intents.filter(x=>x.id.endsWith('-approche')).length,imminent:intents.filter(x=>x.id.endsWith('-imminente')).length,marginM:50,windowBeforeM:150,windowAfterM:30,simulationOnly:true,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,sourceClosureProven:false,terrainValidated:false};
// Private recipe plus separately retained expected seal for R38S. Never publish.
const recipe={schema:'R38S-study-recipe-v1',expectedTraceSha:d.expectedTraceSha,expectedManifestSha:d.expectedManifestSha,expectedRevision:d.expectedRevision,bindingId:bound.bindingId,candidates:kept.map(({id,type,side,startM,endM,qualified,status})=>({id,type,side,startM,endM,qualified,status})),risk:certificate.risk,unresolved:certificate.unresolved,navigationAuthorized:false};
await writeFile(join(out,'recipe-private.json'),JSON.stringify(recipe,null,2));await writeFile(join(out,'recipe-pin-private.txt'),await digestText(canonicalV4(recipe)));
await writeFile(join(out,'private-study.json'),JSON.stringify({classified,intents,...result},null,2));await writeFile(join(out,'receipt.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));

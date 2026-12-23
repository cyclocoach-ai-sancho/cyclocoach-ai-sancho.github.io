import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {buildTrace} from '../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {replayDirections} from '../coach-route-forecast/session/r38/directional-replay.mjs';
const dir=process.argv[2];assert.ok(dir);
const reference=JSON.parse(await readFile(join(dir,'manoeuvre-reference.json'),'utf8'));
assert.equal(reference.passed,8);
const receipts=[];
for(const w of reference.windows){
 assert.equal(w.passed,w.candidateCount);
 const s=JSON.parse(await readFile(join(dir,'study-'+w.tag+'.json'),'utf8'));
 const list=JSON.parse(s.manifest).body.records,raws=new Map(await Promise.all(list.map(async r=>[r.id,await readFile(join(dir,r.id+'.json'),'utf8')])));
 const options={...s,catalog:{readPack:async(rev,id)=>rev===s.expectedRevision&&raws.has(id)?{raw:raws.get(id)}:null},source:'generated',selectedEdges:s.edges,explicit:true};
 const trace=buildTrace(s.item),pts=s.item.segments[0],frames=[];
 // 20 km/h, fixes every 2 seconds, synthetic 3 m accuracy; no real GPS proof.
 const speed=20/3.6,step=2*speed;let i=0;
 for(let m=0;m<trace.total;m+=step){
  while(i<trace.segments.length-1&&trace.segments[i].start+trace.segments[i].len<m)i++;
  const seg=trace.segments[i],a=pts[seg.i],b=pts[seg.i+1],f=(m-seg.start)/seg.len,now=1700000000000+frames.length*2000;
  frames.push({now,fix:{lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,accuracy:3,timestamp:now},hydration:frames.length%50===0});
 }
 const r=await replayDirections(options,frames,{explicitReplay:true});
 assert.equal(r.status,'REPLAY-ONLY');assert.equal(r.candidateCount,w.candidateCount);
 const events=r.events.filter(e=>e.kind==='direction'),unique=new Set(events.map(e=>e.id));
 assert.equal(events.length,unique.size);
 for(const e of events){assert.ok(e.distanceM>=8&&e.distanceM<=150);assert.ok(r.events.some(v=>v.kind==='display'&&v.at===e.at));assert.equal(e.bipMs,140);assert.equal(e.voiceDelayMs,300)}
 const approach=events.filter(e=>e.id.endsWith('-approche')),imminent=events.filter(e=>e.id.endsWith('-imminente'));
 // No requirement to announce through ambiguity or missed window.
 // Force an ordinary reminder on the preceding fix, then reproduce an
 // actual approach while that simulated audio slot is occupied. The first
 // approach on the second loop has a clean lead-in; on the first it may be
 // too close to the start, hence test only qualifying cases.
 const first=approach[0],preIndex=frames.findIndex(f=>f.now===first.at)-1;
 const forced=frames.map((f,i)=>({...f,hydration:i===preIndex}));
 const collision=await replayDirections(options,forced,{explicitReplay:true});
 const preemptions=collision.events.filter(e=>e.reason==='PRIORITE-NAVIGATION');
 // Interrupt after a real direction intent, through its synthetic lifetime.
 const broken=frames.map(f=>f.now===first.at+2000?{...f,fix:{...f.fix,accuracy:100}}:f);
 const interruption=await replayDirections(options,broken,{explicitReplay:true});
 assert.ok(interruption.events.some(e=>e.kind==='cancel'&&e.at===first.at+2000&&e.reason==='POSITION-NON-CORROBOREE'));
 assert.ok(!interruption.events.some(e=>['direction','display'].includes(e.kind)&&e.at===first.at+2000));
 const adverse=frames.map(f=>({...f,fix:{...f.fix,timestamp:f.now-11000}}));
 const rejected=await replayDirections(options,adverse,{explicitReplay:true});
 assert.equal(rejected.events.filter(e=>e.kind==='direction'||e.kind==='display').length,0);
 const stopped=frames.map(f=>({...f,fix:{...frames[0].fix,timestamp:f.now}}));
 const stationary=await replayDirections(options,stopped,{explicitReplay:true});
 assert.equal(stationary.events.filter(e=>e.kind==='direction'||e.kind==='display').length,0);
 const refused=await replayDirections(options,frames);
 assert.equal(refused.status,'REPLAY-REFUSED');
 const wrong=await replayDirections({...options,expectedTraceSha:'0'.repeat(64)},frames,{explicitReplay:true});
 assert.notEqual(wrong.status,'REPLAY-ONLY');
 receipts.push({candidateCount:w.candidateCount,frames:r.frames,approaches:approach.length,imminent:imminent.length,approachDistancesM:approach.map(e=>e.distanceM),imminentDistancesM:imminent.map(e=>e.distanceM),visibleFrames:r.events.filter(e=>e.kind==='display').length,staleRejected:true,wrongPinRejected:true,preemptions:preemptions.length,interruptionCancelled:true,stationaryRejected:true,explicitReplayRequired:true});
}
const union=JSON.parse(await readFile(join(dir,'study-union.json'),'utf8'));
const unionList=JSON.parse(union.manifest).body.records,unionRaws=new Map(await Promise.all(unionList.map(async r=>[r.id,await readFile(join(dir,r.id+'.json'),'utf8')])));
const blockedUnion=await replayDirections({...union,catalog:{readPack:async(rev,id)=>rev===union.expectedRevision&&unionRaws.has(id)?{raw:unionRaws.get(id)}:null},source:'generated',selectedEdges:union.edges,explicit:true},[],{explicitReplay:true});
assert.equal(blockedUnion.status,'RESTRICTIONS-UNRESOLVED');
assert.ok(receipts.some(r=>r.preemptions>0),'forced reminder collision must be observed');
console.log(JSON.stringify({receipts,simulationOnly:true,physicalAudio:false,terrainValidated:false,unionRefused:true}));
await writeFile(join(dir,'guidance-replay-receipt.json'),JSON.stringify({receipts,simulationOnly:true,physicalAudio:false,terrainValidated:false,unionRefused:true},null,2));

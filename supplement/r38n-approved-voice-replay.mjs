// Private CCVOICE1 bytes + exact R38L source. No export of voices or routes.
// Emulate AudioContext scheduling using actual WAV metadata/PCM, not sound playback.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {inspectApprovedDirectionFile,approvedStudyClips,directionIds} from '../native-activity/r38n/directional-voice.mjs';
import {createStudyCueGuide,FIELD_CUE_POLICY} from '../native-activity/r38n/study-audio-guide.mjs';
import {buildTrace} from '../coach-route-forecast/session/r32n/navigation-observation.mjs';
import {replayDirections} from '../coach-route-forecast/session/r38/directional-replay.mjs';
const [voicePath,dir]=process.argv.slice(2);assert.ok(voicePath&&dir);
const raw=await readFile(voicePath),blob=new Blob([raw]);
const ticket=await inspectApprovedDirectionFile(blob,{explicit:true});
assert.equal(ticket.count,152);assert.equal(ticket.directionCount,56);assert.equal(approvedStudyClips({...ticket},['hydratation']),null);
await assert.rejects(inspectApprovedDirectionFile(blob));
const changed=Buffer.from(raw);changed[changed.length-1]^=1;
await assert.rejects(inspectApprovedDirectionFile(new Blob([changed]),{explicit:true}));
const clipMap=approvedStudyClips(ticket,['hydratation',...directionIds]);
const pcmStats=[];
for(const [id,b] of clipMap){
 const a=await b.arrayBuffer(),v=new DataView(a);let peak=0,sum=0;
 for(let i=44;i<a.byteLength;i+=2){const x=v.getInt16(i,true)/32768;peak=Math.max(peak,Math.abs(x));sum+=x*x}
 const rms=Math.sqrt(sum/((a.byteLength-44)/2));assert.ok(rms>.001&&peak>.01);
 pcmStats.push({id,duration:ticket.durations[id],peak,rms});
}
function fakeAudio(){
 let now=0,visible=true,contexts=0;const nodes=[],calls=[],outcomes=[];
 const c={currentTime:0,state:'running',destination:{},resume:async()=>{},close:async()=>{},
  decodeAudioData:async a=>({duration:(a.byteLength-44)/96000}),
  createOscillator:()=>node('tone'),createGain:()=>node('gain'),createBufferSource:()=>node('voice')};
 function node(kind){
  const n={kind,started:null,stopped:null,disconnected:false,onended:null,frequency:{value:0},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},
   disconnect(){this.disconnected=true},start(t){assert.equal(this.started,null);if(kind==='voice')assert.ok(!nodes.some(x=>x!==n&&x.kind==='voice'&&x.started!==null&&!x.disconnected&&x.stopped===null),'overlap');this.started=t;calls.push({kind,t,duration:this.buffer?.duration});},
   stop(t){this.stopped=t??c.currentTime}};
  nodes.push(n);return n;
 }
 const g=createStudyCueGuide({context:()=>{contexts++;return c},now:()=>now,visible:()=>visible});
 return {g,c,calls,outcomes,contexts:()=>contexts,
  at(ms){assert.ok(ms>=now);now=ms;c.currentTime=now/1000;for(const x of nodes)if(x.kind==='voice'&&x.started!==null&&x.stopped===null&&!x.disconnected&&x.started+x.buffer.duration<=c.currentTime){x.onended?.()}},
  hide(){visible=false;g.silence()},
  cb(tag){return outcome=>outcomes.push({tag,outcome})},
 };
}
const ref=JSON.parse(await readFile(join(dir,'manoeuvre-reference.json'),'utf8'));
const reports=[];
for(const w of ref.windows){
 const s=JSON.parse(await readFile(join(dir,'study-'+w.tag+'.json'),'utf8')),list=JSON.parse(s.manifest).body.records;
 const raws=new Map(await Promise.all(list.map(async r=>[r.id,await readFile(join(dir,r.id+'.json'),'utf8')])));
 const options={...s,catalog:{readPack:async(rev,id)=>rev===s.expectedRevision&&raws.has(id)?{raw:raws.get(id)}:null},source:'generated',selectedEdges:s.edges,explicit:true};
 const trace=buildTrace(s.item),pts=s.item.segments[0],frames=[];let i=0;
 for(let m=0;m<trace.total;m+=2*20/3.6){
  while(i<trace.segments.length-1&&trace.segments[i].start+trace.segments[i].len<m)i++;
  const seg=trace.segments[i],a=pts[seg.i],b=pts[seg.i+1],f=(m-seg.start)/seg.len,now=1700000000000+frames.length*2000;
  frames.push({now,fix:{lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,accuracy:3,timestamp:now}});
 }
 const replay=await replayDirections(options,frames,{explicitReplay:true});
 assert.equal(replay.status,'REPLAY-ONLY');
 const intents=replay.events.filter(e=>e.kind==='direction');assert.equal(intents.length,8);
 const f=fakeAudio(),g=f.g,ids=intents.map(e=>e.clip),at=e=>e.at-frames[0].now+2000;
 await g.test();f.at(1000);assert.ok(g.confirm());
 assert.equal(await g.prepareStudyLibrary({...ticket},ids,{explicitReplay:true}),false);
 assert.equal(await g.prepareStudyLibrary(ticket,['cadence-basse'],{explicitReplay:true}),false);
 assert.ok(await g.prepareStudyLibrary(ticket,ids,{explicitReplay:true}));
 const start=f.calls.length,first=intents[0];
 f.at(at(first)-1000);
 assert.ok(g.playVoice(f.cb('ordinary')));
 f.at(at(first));
 // These checks do not disturb the existing hydration slot.
 assert.equal(g.playStudyDirection(first,first.at+1001,f.cb('stale'),{explicitReplay:true}),false);
 assert.equal(g.playStudyDirection(first,first.at,f.cb('no consent')),false);
 assert.equal(g.playStudyDirection({...first,text:'wrong'},first.at,f.cb('wrong'),{explicitReplay:true}),false);
 assert.equal(g.playStudyDirection({...first,distanceM:50},first.at,f.cb('wrong distance'),{explicitReplay:true}),false);
 for(const e of intents){
  f.at(at(e));const n=f.calls.length;
  assert.ok(g.playStudyDirection(e,e.at,f.cb(e.id),{explicitReplay:true}),'direction refused');
  assert.equal(g.presentation().text,'Simulation — '+e.text);
  assert.equal(g.presentation().kind,'direction');
  assert.equal(g.playVoice(f.cb('overlap ordinary')),false);
  assert.equal(g.playStudyDirection(e,e.at,f.cb('duplicate'),{explicitReplay:true}),false);
  const a=f.calls.slice(n);assert.equal(a.length,2);assert.equal(a[0].kind,'tone');assert.equal(a[1].kind,'voice');
  assert.ok(Math.abs(a[1].t-a[0].t-FIELD_CUE_POLICY.voiceDelaySeconds)<1e-8);
  assert.equal(a[1].duration,ticket.durations[e.clip]);
 }
 f.at(at(intents.at(-1))+4000);
 assert.equal(f.outcomes.filter(e=>e.outcome==='ended'&&e.tag.startsWith('intersection')).length,8);
 assert.equal(f.outcomes.filter(e=>e.tag==='ordinary'&&e.outcome==='cancelled').length,1);
 assert.equal(f.contexts(),1);
 // Separate explicit replay session, same context: cancellation removes visual and sound.
 assert.ok(await g.prepareStudyLibrary(ticket,ids,{explicitReplay:true}));
 assert.ok(g.playStudyDirection(first,first.at,f.cb('interruption'),{explicitReplay:true}));
 g.cancelStudyDirection();assert.equal(g.presentation(),null);
 assert.ok(f.outcomes.some(e=>e.tag==='interruption'&&e.outcome==='cancelled'));
 f.hide();assert.equal(g.playStudyDirection(intents[1],intents[1].at,f.cb('hidden'),{explicitReplay:true}),false);
 assert.equal(g.presentation(),null);g.dispose();
 reports.push({intents:intents.length,completed:8,ordinaryPreempted:1,rejectedDuplicate:true,rejectedStale:true,rejectedWrongText:true,rejectedWrongDistance:true,interruptionCancelled:true,hiddenRejected:true,contexts:f.contexts(),clipCount:new Set(ids).size,cuesScheduled:f.calls.slice(start).filter(e=>e.kind==='tone').length});
}
const receipt={count:ticket.count,directionCount:ticket.directionCount,eligibleClipsWithSignal:pcmStats.length,rangeSeconds:[Math.min(...pcmStats.map(e=>e.duration)),Math.max(...pcmStats.map(e=>e.duration))],rangePeak:[Math.min(...pcmStats.map(e=>e.peak)),Math.max(...pcmStats.map(e=>e.peak))],rangeRms:[Math.min(...pcmStats.map(e=>e.rms)),Math.max(...pcmStats.map(e=>e.rms))],mutatedPackRejected:true,forgedTicketRejected:true,windows:reports,physicalAudibility:false,actualAudioContext:false,terrainValidated:false};
await writeFile(join(dir,'approved-voice-replay-receipt.json'),JSON.stringify(receipt,null,2));
console.log(JSON.stringify(receipt));

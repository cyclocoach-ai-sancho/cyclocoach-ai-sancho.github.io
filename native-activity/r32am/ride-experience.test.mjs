import test from 'node:test';import assert from 'node:assert/strict';
import {createRideExperience} from './ride-experience.mjs';
import {createWakeControl} from './wake-control.mjs';
import {normalizeSample} from '../r32r/journal.mjs';
const t=1800000000000,id='test',header=(count,at=t,status='RECORDING')=>({id,count,lastAt:at,status});
function fixture({online=false}={}){
 let at=t,visible=true,tones=0,plays=0,stops=0,confirmed=false,terminal=null;
 const nav={onLine:online},guide={test:async()=>true,confirm:()=>confirmed=true,tonesBusy:()=>false,prepareVoice:async()=>true,clearVoice(){},preview:async()=>true,voiceUsable:()=>true,playVoice(done){plays++;terminal=done;return true},stopVoice(){stops++;terminal?.('cancelled');terminal=null},silence(){this.stopVoice()},dispose(){this.silence()},step(k,x,y,o){if(o.audible&&confirmed){tones++;return true}return false},summary:()=>({soundConfirmedByUser:confirmed,audibilityProven:false})};
 const wakeFactory=()=>({arm:async()=>true,riding(){},close(){},summary:()=>({state:'ACQUIRED',losses:0})});
 const e=createRideExperience({guide,wakeFactory,nav,visible:()=>visible,now:()=>at});
 async function voice(){await e.testBip();e.confirmBip();await e.prepareVoice({status:'VERIFIED',source:'FICHIER',clip:new Blob(['test-only'])});await e.previewVoice();e.confirmVoice()}
 function sample(i,count=i+1,{pause=false,age=0}={}){at=t+i*1000;const ev=normalizeSample({at,position:{timestamp:at-age,coords:{latitude:48+i*.00009,longitude:2,accuracy:3,speed:pause?0:10}}});e.accept(ev,header(count,at))}
 function control(kind,i,count){at=t+i*1000;e.accept({kind,at},header(count,at,kind==='STOP'?'STOPPED':'RECORDING'))}
 return {e,nav,voice,sample,control,setVisible:x=>visible=x,setTime:x=>at=x,stats:()=>({tones,plays,stops}),endVoice:()=>{const f=terminal;terminal=null;f?.('ended')}}
}
test('600 seconds of corroborated rolling, confirmed approved port, one request, no target',async()=>{
 const f=fixture();f.e.configure(30);await f.voice();f.e.start(header(1));
 for(let i=1;i<=615;i++){f.sample(i);if(f.stats().plays>0)f.endVoice()}
 const v=f.e.summary();assert.equal(v.stage,1);assert.equal(v.bipRequested,1);assert.equal(v.hydration.slots,1);assert.equal(v.hydration.requests,1);assert.equal(v.hydration.ended,1);assert.equal(f.stats().plays,1);assert.equal(v.cadenceTarget,null);assert.equal(v.physicalAudibilityProven,false);
 f.control('STOP',616,617);assert.equal(f.e.summary().finished,true);
});
test('unconfirmed voice, online pilot, stationary and paused samples never fabricate reminders',async()=>{
 for(const online of [true,false]){
  const f=fixture({online});f.e.configure(30);if(online)await f.voice();f.e.start(header(1));for(let i=1;i<=615;i++)f.sample(i);
  assert.equal(f.e.summary().hydration.slots,1);assert.equal(f.e.summary().hydration.requests,0);assert.equal(f.e.summary().hydration.skippedUnavailable,1)
 }
 const f=fixture();await f.voice();f.e.start(header(1));for(let i=1;i<=700;i++)f.sample(i,i+1,{pause:true});assert.equal(f.e.summary().hydration.slots,0);
 f.control('PAUSE',701,702);f.control('RESUME',800,703);for(let i=801;i<850;i++)f.sample(i,i-97);assert.equal(f.e.summary().hydration.slots,0);
});
test('recovery cannot replay previous stages/voice; visibility and duplicate sequences interrupt',async()=>{
 const f=fixture();await f.voice();f.e.configure(30);f.e.recover(header(50,t,'INTERRUPTED'));f.control('RESUME',1,51);for(let i=2;i<=650;i++)f.sample(i,i+50);assert.equal(f.e.summary().stage,0);assert.equal(f.e.summary().hydration.slots,0);assert.equal(f.stats().plays,0);
 const g=fixture();g.e.start(header(1));g.sample(1);g.sample(2,4);assert.equal(g.e.summary().clockGaps,1);g.setVisible(false);g.sample(3,5);assert.equal(g.e.summary().hydration.requests,0);g.e.suspend();assert.equal(g.e.summary().physicalScreenObserved,false);
});
test('wake loss counts and one visible reacquisition; close releases and blocks late requests',async()=>{
 class Sentinel extends EventTarget{released=false;async release(){if(this.released)return;this.released=true;this.dispatchEvent(new Event('release'))}}
 let visible=true,loss=0;const nodes=[],nav={wakeLock:{request:async()=>{const s=new Sentinel();nodes.push(s);return s}}};
 const w=createWakeControl({nav,visible:()=>visible,onLoss:()=>loss++});await w.arm();w.riding(true);assert.equal(w.summary().state,'ACQUIRED');await nodes[0].release();await new Promise(r=>setImmediate(r));assert.equal(w.summary().reacquired,1);assert.equal(nodes.length,2);await nodes[1].release();await new Promise(r=>setImmediate(r));assert.equal(nodes.length,2);assert.equal(loss,2);w.close();assert.equal(w.summary().state,'STOPPED');
 let resolve;const late=new Sentinel(),p=createWakeControl({nav:{wakeLock:{request:()=>new Promise(r=>resolve=r)}},visible:()=>visible});const demand=p.arm();visible=false;p.close();resolve(late);await demand;assert.equal(late.released,true);assert.equal(p.summary().acquired,0);
 const absent=createWakeControl({nav:{},visible:()=>true});await absent.arm();assert.equal(absent.summary().state,'UNAVAILABLE')
});

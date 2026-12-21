import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserObservations} from './browser-observations.mjs';
import {createNativeRecorderFixture,attachRecorderLifecycle} from './recorder.mjs';
import {beginJournal,appendJournal,verifyJournal,normalizeSample} from '../r32r/journal.mjs';
import {analyzeNativeActivity} from '../r32r/analysis.mjs';
import {createClock} from '../../clock/paris-clock-v1.mjs';
const base=1760000000000,user={explicit:true,atRest:true},id='12345678-1234-1234-1234-123456789abc';
function time(){let t=base;return {now:()=>t,mono:()=>t-base,advance:ms=>{t+=ms},clock:createClock({wall:()=>t,monotonic:()=>t-base})}}
const position=(at,lon=.001)=>({timestamp:at,coords:{latitude:49,longitude:lon,accuracy:3,altitude:123,altitudeAccuracy:4,speed:5}});
function memoryStore(){
 let entries=new Map(),analysisFail=false,delay=null;
 const read=async id=>{const x=entries.get(id);if(!x)throw Error('ABSENT');const v=await verifyJournal(x.header,x.rows);return {...v,analysis:x.analysis??null,analysisPending:v.header.status==='STOPPED'&&!x.analysis}};
 const append=async(id,{expectedHead,events})=>{if(delay)await delay;const x=entries.get(id);if(x.header.head!==expectedHead)throw Error('HEAD-CONFLICT');const next=await appendJournal(x.header,events);entries.set(id,{header:next.header,rows:[...x.rows,...next.rows],analysis:x.analysis});return {...next,verifiedWrite:true}};
 const analyzeSaved=async id=>{if(analysisFail)throw Error('ANALYSIS-FAILED');const x=entries.get(id);x.analysis=await analyzeNativeActivity(x.header,x.rows);return read(id)};
 return {fixtureOnly:true,read,append,list:async()=>[...entries.values()].map(x=>x.header),start:async({at})=>{if(entries.has(id))throw Error('DUPLICATE');const x=await beginJournal(id,at,{provenance:'FIXTURE'});entries.set(id,{header:x.header,rows:[x.row]});return read(id)},recover:(id,{at,expectedHead})=>append(id,{expectedHead,events:[{kind:'INTERRUPT',at}]}),finish:async(id,{at,expectedHead})=>{await append(id,{expectedHead,events:[{kind:'STOP',at}]});return analyzeSaved(id)},analyzeSaved,failAnalysis:v=>analysisFail=v,delay:p=>delay=p}
}
function fakeSource(t){
 let state='IDLE',gps=true;
 return {start:async()=>{state='READY'},stop:async()=>{state='IDLE'},status:()=>({state}),read:()=>{if(state!=='READY')throw Error('NOT-READY');return normalizeSample({at:t.now(),position:gps?position(t.now(),.001+(t.now()-base)*.00000006):null})},gps:v=>gps=v}
}
function setup(store=memoryStore()){const t=time(),source=fakeSource(t);let visible=true;const r=createNativeRecorderFixture({explicit:true,store,source,clock:t.clock,visible:()=>visible});return {t,source,store,r,visibility:v=>visible=v}}
test('browser API adapter uses original BLE timestamps and rejects missing/stale readings; GPS error clears old position',async()=>{
 const t=time();let fix,err,cleared=0,released=0;const devices=[{id:'H',gatt:{}},{id:'C',gatt:{}}],chs={};
 const nav={geolocation:{watchPosition:(f,e,o)=>{fix=f;err=e;assert.equal(o.maximumAge,0);return 7},clearWatch:w=>{assert.equal(w,7);cleared++}},bluetooth:{getDevices:async()=>devices}};
 const source=createBrowserObservations({nav,storage:{getItem:()=>JSON.stringify({heart:'H',cadence:'C'})},visible:()=>true,clock:t.clock,monotonic:t.mono,lease:async()=>()=>released++,makeChannel:(kind,{clock})=>{
  const c={reader:{at:null,eventAt:null},linked:true,run:(d,signal)=>{assert.equal(d.id,kind==='heart'?'H':'C');return new Promise(ok=>signal.addEventListener('abort',ok,{once:true}))},view:()=>({linked:c.linked,valid:true,value:kind==='heart'?130:90})};chs[kind]=c;return c
 }});
 await source.start(user);t.advance(1000);fix(position(t.now()));chs.heart.reader.at=t.mono();chs.cadence.reader.eventAt=t.mono();let a=source.read();assert.equal(a.gps.altitudeM,123);assert.equal(a.heart.timestamp,base+1000);assert.equal(a.cadence.timestamp,base+1000);
 t.advance(1000);fix(position(base+900,8));a=source.read();assert.equal(a.gps.lon,.001);assert.equal(a.heart.timestamp,base+1000);assert.equal(a.cadence.timestamp,base+1000);
 t.advance(3000);assert.equal(source.read().heart.status,'STALE-OR-CLOCK');chs.cadence.linked=false;assert.equal(source.read().cadence.status,'UNLINKED');err();assert.equal(source.read().gps.status,'ABSENT');await source.stop();assert.equal(cleared,1);assert.equal(released,1)
});
test('shared BLE lease not released until native handshake task settles',async()=>{
 const t=time();let release,done;const source=createBrowserObservations({nav:{geolocation:{watchPosition:()=>1,clearWatch:()=>{}},bluetooth:{getDevices:async()=>[]}},storage:{getItem:()=>null},visible:()=>true,clock:t.clock,monotonic:t.mono,lease:async()=>()=>{release=true},makeChannel:()=>({run:()=>new Promise(ok=>{const old=done;done=()=>{old?.();ok()}}),view:()=>({linked:false,valid:false})})});
 await source.start(user);const stop=source.stop();assert.equal(source.status().state,'STOPPING');assert.equal(release,undefined);done();await stop;assert.equal(release,true);assert.equal(source.status().state,'IDLE')
});
test('requires explicit source and first usable GPS; sensors optional; save auto-analysis with observed gaps',async()=>{
 const {r,t,source,store}=setup();await assert.rejects(r.prepare({explicit:true}),/ARRET/);await r.prepare(user);source.gps(false);await assert.rejects(r.start(user),/GPS-NON-PRET/);assert.equal((await store.list()).length,0);source.gps(true);await r.start(user);
 t.advance(1000);await r.tick();source.gps(false);t.advance(1000);await r.tick();t.advance(1000);await r.pause(user);assert.equal(r.status().state,'PAUSED');t.advance(1000);await r.tick();assert.equal(r.status().durableEvents,4);source.gps(true);await r.resume(user);t.advance(1000);await r.tick();t.advance(1000);const saved=await r.finish(user);assert.equal(saved.state,'SAVED');assert.equal(saved.analysis.analysisComplete,false);assert.equal(saved.analysis.trainingAssessment,'NOT-APPLICABLE');assert.equal(saved.analysis.distanceM,null);assert.equal((await store.read(id)).rows[2].event.gps.status,'ABSENT')
});
test('delayed interval is interrupted, no automatic sample or resumption; explicit resume only',async()=>{
 const {r,t,store}=setup();await r.prepare(user);await r.start(user);t.advance(1000);await r.tick();t.advance(4001);assert.equal((await r.tick()).state,'INTERRUPTED');const count=r.status().durableEvents;t.advance(1000);await r.tick();assert.equal(r.status().durableEvents,count);await r.resume(user);t.advance(1000);await r.tick();t.advance(1000);await r.finish(user);const a=(await store.read(id)).analysis;assert.equal(a.interruptedMs,5001);assert.equal(a.rollingMs,0)
});
test('visibility interruption after pending append, no auto-resume, fresh GPS on explicit reconnect',async()=>{
 const {r,t,store,source,visibility}=setup();await r.prepare(user);await r.start(user);let release;store.delay(new Promise(ok=>release=ok));t.advance(1000);const tick=r.tick();await Promise.resolve();t.advance(1000);visibility(false);const hidden=r.hidden(),alsoHidden=r.hidden();release();store.delay(null);await tick;await hidden;await alsoHidden;assert.equal(r.status().state,'INTERRUPTED');assert.equal(source.status().state,'IDLE');visibility(true);t.advance(1000);await assert.rejects(r.resume(user),/ARRET/);await r.reconnect(user);await r.resume(user);assert.equal(r.status().state,'RECORDING')
});
test('recovery of actual persisted state requires explicit selection and interruption, never auto-starts new ride',async()=>{
 const first=setup();await first.r.prepare(user);await first.r.start(user);first.t.advance(1000);await first.r.tick();
 const second=setup(first.store);second.t.advance(10000);const prepared=await second.r.prepare(user);assert.equal(prepared.state,'RECOVERY-REQUIRED');await assert.rejects(second.r.start(user),/START-STATE/);const resumed=await second.r.recover({...user,id});assert.equal(resumed.state,'INTERRUPTED');assert.equal((await first.store.list()).length,1);second.t.advance(1000);await second.r.finish(user);assert.equal(second.r.status().state,'SAVED')
});
test('STOP durable with analysis pending if computation fails; retry after save',async()=>{
 const {r,t,store}=setup();await r.prepare(user);await r.start(user);t.advance(1000);store.failAnalysis(true);assert.equal((await r.finish(user)).state,'SAVED-ANALYSIS-PENDING');assert.equal((await store.read(id)).header.status,'STOPPED');store.failAnalysis(false);assert.equal((await r.retryAnalysis(user)).state,'SAVED')
});
test('clock discontinuity and non-fixture store are refused; cancel preparation leaves no activity',async()=>{
 const {r,store}=setup();assert.throws(()=>createNativeRecorderFixture({explicit:true,store:{fixtureOnly:false},source:{}}),/FIXTURE/);await r.prepare(user);await r.cancel(user);assert.equal(r.status().state,'CLOSED');assert.equal((await store.list()).length,0);
 let wall=base,mono=0;const clock=createClock({wall:()=>wall,monotonic:()=>mono}),source=fakeSource({now:()=>wall});const next=createNativeRecorderFixture({explicit:true,store:memoryStore(),source,clock,visible:()=>true});await next.prepare(user);await next.start(user);wall+=10000;mono+=1000;await assert.rejects(next.tick(),/HORLOGE-DISCONTINUE/);assert.equal(next.status().state,'REVIEW')
});
test('lifecycle listener triggers best-effort interruption and detaches cleanly',async()=>{
 const doc=new EventTarget(),win=new EventTarget();doc.hidden=false;let run,cleared=false,n=0;const recorder={tick:async()=>n++,hidden:async()=>n+=100};const detach=attachRecorderLifecycle(recorder,{doc,win,interval:f=>{run=f;return 3},clear:k=>{assert.equal(k,3);cleared=true}});run();doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));run();win.dispatchEvent(new Event('pagehide'));detach();win.dispatchEvent(new Event('pagehide'));assert.equal(n,201);assert.equal(cleared,true)
});

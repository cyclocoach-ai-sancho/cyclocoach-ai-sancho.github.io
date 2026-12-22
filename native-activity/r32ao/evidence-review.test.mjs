import test from 'node:test';import assert from 'node:assert/strict';
import {beginJournal,appendJournal,normalizeSample} from '../r32r/journal.mjs';
import {createRideExperience} from '../r32an/ride-experience.mjs';
import {createPassiveObserver} from '../r32an/passive-observer.mjs';
import {reviewTemporaryEvidence,reviewRecordedEvidence} from './evidence-review.mjs';
const id='10000000-0000-4000-8000-000000000033',t=1800000000000;
const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
async function fixture({long=false,provenance='DEVICE',stop=true}={}){
 let now=t,confirmed=false,tones=0,terminal=null,armed=false,requests=0;
 const guide={async test(){tones++;return true},confirm(){confirmed=true;return true},tonesBusy:()=>false,prepareVoice:async()=>true,clearVoice(){},preview:async()=>true,voiceUsable:()=>true,playVoice(done){terminal=done;return true},stopVoice(){terminal?.('cancelled');terminal=null},silence(){this.stopVoice()},dispose(){this.silence()},step(k,x,y,o){if(o.audible&&confirmed){tones++;return true}return false},summary:()=>({soundConfirmedByUser:confirmed,tonesRequested:tones,tonesUnavailable:0,audioFault:false,audibilityProven:false,hiddenDeadlineSoundGuaranteed:false})};
 const wakeFactory=()=>({arm:async()=>{requests++;armed=true;return true},riding(){},close(){armed=false},summary:()=>({state:armed?'ACQUIRED':'STOPPED',requests,acquired:requests,losses:0,reacquired:0,refused:0,unavailable:0,physicalScreenObserved:false})});
 const e=createRideExperience({guide,wakeFactory,nav:{onLine:false},visible:()=>true,now:()=>now});e.configure(long?30:0);await e.armWake();await e.testBip();e.confirmBip();await e.prepareVoice({status:'VERIFIED',source:'FICHIER',clip:new Blob(['fixture'])});await e.previewVoice();e.confirmVoice();
 const cap=createPassiveObserver();const start=await beginJournal(id,t,{provenance});let header=start.header;const rows=[start.row];e.start(header);cap.start(header,null);
 async function push(event,sidecar=null){const a=await appendJournal(header,[event]);header=a.header;rows.push(...a.rows);e.accept(event,header);cap.accept(event,header,sidecar)}
 for(let i=1;i<=(long?615:12);i++){
  now=t+i*1000;const ev=normalizeSample({at:now,position:{timestamp:now,coords:{latitude:48+i*.00009,longitude:2,accuracy:3,speed:10,altitude:100}},heart:{linked:true,valid:true,value:120,timestamp:now}});
  const g=ev.gps;await push(ev,{sampleAt:ev.at,timestamp:g.timestamp,lat:g.lat,lon:g.lon,accuracyM:g.accuracyM,speedMps:g.speedMps,heading:0});if(terminal){const f=terminal;terminal=null;f('ended')}
 }
 if(stop){now+=1000;await push({kind:'STOP',at:now})}
 const json={schema:'CCAI-R32AN-observations-temporaires-v1',activityId:id,sourceHead:header.head,evidence:e.summary(),cap:cap.summary().course,routeStatus:cap.summary().routeStatus,sameDuraDeclared:null,map:{zoomChanges:1,recentres:1,overviewChanges:0,fullscreenAccepted:0,fullscreenRefused:0,fullscreenObserved:false},batteryBefore:80,batteryEnd:79,noChargingDeclared:true,hydrationHeard:long?'all':'no-slot',stageBipsHeardDeclared:long,physicalAudibilityProven:false,physicalScreenObserved:false};
 return {header,rows,json}
}
const run=(f,x=f.json,opts={})=>reviewTemporaryEvidence({header:f.header,rows:f.rows,mode:'FREE-GPS',bytes:x===null?null:bytes(x),explicit:true,...opts});
test('review real R32AN-shaped synthetic session: journal, native cap, hydration and declarations stay separate',async()=>{
 const f=await fixture({long:true}),r=await run(f);assert.equal(r.status,'BILAN-COMPATIBLE-NON-AUTHENTIFIE');assert.equal(r.journal.gpsDistinct,615);assert.equal(r.signals.heart,'MESURE-ENREGISTREE');assert.equal(r.signals.cadence,'NON-OBSERVE');assert.equal(r.observations.cap.nativeFixes,615);assert.equal(r.observations.hydration.slots,1);assert.equal(r.observations.hydration.ended,1);assert.equal(r.observations.session.stageBipsHeard,'DECLARE-ENTENDU');assert.equal(r.observations.battery.declaredDropPercentagePoints,1);assert.equal(r.observations.battery.autonomyEstimate,null);assert.equal(r.temporaryEvidenceAuthenticated,false);assert.equal(r.physicalAudibilityProven,false);assert.equal(r.physicalScreenObserved,false);assert.equal(r.offlineProven,false);assert.equal(r.onlineProven,false);assert.equal(r.navigationAuthorized,false);assert.equal(r.cadenceTarget,null);assert.ok(!JSON.stringify(r).includes(id));assert.ok(!JSON.stringify(r).includes(f.header.head))
});
test('missing copied evidence never implies failure or a positive physical test',async()=>{
 const f=await fixture(),r=await run(f,null);assert.equal(r.status,'BILAN-NON-FOURNI');assert.equal(r.observations,null);assert.equal(r.journal.samples,12);assert.equal(r.signals.cadence,'NON-OBSERVE')
});
test('reject different activity, STOP, unknown fields, forged flags, malformed bytes and inflated telemetry',async()=>{
 const f=await fixture();
 for(const change of [
  x=>{x.sourceHead='a'.repeat(64)},x=>{x.activityId='10000000-0000-4000-8000-000000000044';x.evidence.activityId=x.activityId},
  x=>{x.extra='hidden'},x=>{x.evidence.activationAuthorized=true},x=>{x.physicalScreenObserved=true},x=>{x.cap.nativeFixes=99999},
  x=>{x.evidence.observedMs=99999},x=>{x.evidence.hydration.slots=1},x=>{x.evidence.guide.tonesRequested=-1},x=>{x.evidence.wake.losses=2},x=>{x.sameDuraDeclared=true}
 ]){const x=structuredClone(f.json);change(x);await assert.rejects(run(f,x),/BILAN-/)}
 for(const raw of [new Uint8Array(0),new Uint8Array(65537),new Uint8Array([0xff]),bytes({})])await assert.rejects(reviewTemporaryEvidence({...f,mode:'FREE-GPS',bytes:raw,explicit:true}),/BILAN-/);
 const bad=structuredClone(f);bad.rows[1].event.gps.lat+=.00001;await assert.rejects(run(bad),/DIGEST/);
 await assert.rejects(run(await fixture({stop:false})),/ACTIVITE-NON-ARRETEE/);
 await assert.rejects(run(await fixture({provenance:'FIXTURE'})),/ACTIVITE-NON-ARRETEE/);
 await assert.rejects(run(f,f.json,{explicit:false}),/CONSENTEMENT/);await assert.rejects(run(f,f.json,{signal:AbortSignal.abort()}),/INTERROMPU/)
});
test('contradictory human declarations flagged; no extrapolated autonomy and no inference about route',async()=>{
 const f=await fixture(),x=structuredClone(f.json);x.batteryEnd=82;x.hydrationHeard='all';const r=await run(f,x);assert.equal(r.status,'BILAN-A-EXAMINER');assert.ok(r.alerts.includes('DECLARATION-HYDRATATION-A-REVOIR'));assert.ok(r.alerts.includes('BATTERIE-DECLARATION-A-REVOIR'));assert.equal(r.observations.battery.declaredDropPercentagePoints,null);assert.equal(r.routeIdentityProven,false);
 x.batteryEnd=78;x.noChargingDeclared=false;x.hydrationHeard=null;assert.equal((await run(f,x)).observations.battery.declaredDropPercentagePoints,null);
 x.routeStatus='TRACE-SEULE';x.sameDuraDeclared=true;const g=await run(f,x,{mode:'FREE-GPX'});assert.equal(g.observations.sameDuraDeclared,true);assert.equal(g.routeIdentityProven,false)
});
test('read-only adapter holds common lease, rereads report and context, stops on mismatch/abort',async()=>{
 const f=await fixture();let held=false,reads=0,contexts=0,reports=0,releases=0,change=false;
 const j={header:f.header,rows:f.rows,verified:true},r={report:{id,sourceHead:f.header.head},fitSha:null,verified:true},opts={bytes:bytes(f.json),explicit:true,atRest:true,idleConfirmed:true,visible:()=>true};
 const bank={deviceBankOnly:true,acquire:async()=>{assert.equal(held,false);held=true;return()=>{assert.ok(held);held=false;releases++}},store:{read:async i=>{assert.equal(i,id);assert.ok(held);reads++;return j}},context:async()=>{assert.ok(held);contexts++;return null}};
 const report={deviceBankOnly:true,read:async()=>{assert.ok(held);reports++;return change&&reports%2===0?{...r,fitSha:'b'.repeat(64)}:r}};
 const a=await reviewRecordedEvidence(bank,report,id,opts);assert.equal(a.reportBindingVerified,true);assert.equal(a.sourceRechecked,true);assert.equal(a.sourceWritten,false);assert.deepEqual([reads,contexts,reports,releases],[2,2,2,1]);
 change=true;await assert.rejects(reviewRecordedEvidence(bank,report,id,opts),/SOURCE-MODIFIEE/);assert.equal(releases,2);
 await assert.rejects(reviewRecordedEvidence(bank,report,id,{...opts,idleConfirmed:false}),/CONSENTEMENT/);assert.equal(releases,2);
 await assert.rejects(reviewRecordedEvidence(bank,report,id,{...opts,signal:AbortSignal.abort()}),/INTERROMPU/);assert.equal(held,false)
});
test('paused/recovered partial session cannot claim earlier stages; closure and missing GPS stay explicit',async()=>{
 const b=await beginJournal(id,t,{provenance:'DEVICE'});let header=b.header,rows=[b.row];const add=async e=>{const a=await appendJournal(header,[e]);header=a.header;rows.push(...a.rows)};
 await add(normalizeSample({at:t+1000}));await add({kind:'INTERRUPT',at:t+2000});const e=createRideExperience({nav:{},visible:()=>true,now:()=>header.lastAt});e.recover(header);
 await add({kind:'RESUME',at:t+100000});e.accept(rows.at(-1).event,header);await add(normalizeSample({at:t+101000}));e.accept(rows.at(-1).event,header);
 await add({kind:'STOP',at:t+102000});e.accept(rows.at(-1).event,header);
 const f=await fixture(),x=structuredClone(f.json);x.evidence=e.summary();x.sourceHead=header.head;x.cap=null;x.routeStatus='REPRISE-TRACE-NON-RECHARGEE';x.hydrationHeard=null;
 const r=await run({header,rows,json:x});assert.equal(r.status,'BILAN-A-EXAMINER');assert.ok(r.alerts.includes('REPRISE-BILAN-PARTIEL'));assert.equal(r.journal.interruptions,1);assert.equal(r.journal.observedMsUpper,2000);assert.equal(r.observations.session.observedMs,1000);assert.equal(r.signals.gps,'NON-OBSERVE');assert.equal(r.observations.hydration.slots,0);assert.equal(r.observations.cap,null)
});
test('bound mode read-only review rejects context mutation, reports lacking exact STOP and missing visibility',async()=>{
 const f=await fixture(),x=structuredClone(f.json);x.routeStatus='TRACE-SEULE';x.sameDuraDeclared=true;
 const ctx={mode:'TRAINING-IMPORTED',sourceHead:f.header.head,actualActivityCreated:true,status:'STOPPED',binding:{contextDigest:'b'.repeat(64)}};
 const j={...f,verified:true};let n=0,released=0,alter=false;
 const bank={deviceBankOnly:true,acquire:async()=>()=>{released++},store:{read:async()=>j},context:async()=>{n++;return alter&&n%2===0?{...ctx,binding:{contextDigest:'c'.repeat(64)}}:ctx}};
 const opt={explicit:true,atRest:true,idleConfirmed:true,visible:()=>true,bytes:bytes(x)};
 const rb={deviceBankOnly:true,read:async()=>({verified:true,report:{id,sourceHead:f.header.head},fitSha:null})};
 const r=await reviewRecordedEvidence(bank,rb,id,opt);assert.equal(r.mode,'TRAINING-IMPORTED');assert.equal(r.contextBindingVerified,true);assert.equal(r.routeIdentityProven,false);
 alter=true;await assert.rejects(reviewRecordedEvidence(bank,rb,id,opt),/SOURCE-MODIFIEE/);assert.equal(released,2);
 await assert.rejects(reviewRecordedEvidence(bank,{...rb,read:async()=>null},id,opt),/SOURCE-NON-VERIFIEE/);assert.equal(released,3);
 await assert.rejects(reviewRecordedEvidence(bank,rb,id,{...opt,visible:()=>false}),/ACTION-A-L-ARRET/);assert.equal(released,3);
});

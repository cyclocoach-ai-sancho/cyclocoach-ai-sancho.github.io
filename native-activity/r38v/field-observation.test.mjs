import test from 'node:test';
import assert from 'node:assert/strict';
import {speedDisplay,motionAdapter,createFieldMotionSidecar} from './field-observation.mjs';
const running={state:'RECORDING',durableStatus:'RECORDING',activityId:'test-one'},stopped={...running,state:'SAVED',durableStatus:'STOPPED'};
const arm={explicitConsent:true,fixedMountDeclared:true,atRest:true};
function harness(){let t=0,hidden=false,handler,visibility,starts=0,stops=0;const sidecar=createFieldMotionSidecar({clock:()=>t,wallClock:()=>1700000000000+t,visible:()=>!hidden,secure:()=>true,subscribeVisibility:f=>{visibility=f;return ()=>{visibility=null}},adapterFactory:async()=>({start(h){handler=h;starts++},stop(){stops++}})});return {sidecar,read(n,raw=[0,0,9.81]){t=n;handler?.reading({t,raw})},hide(){hidden=true;visibility?.()},show(){hidden=false},error(){handler?.error()},get starts(){return starts},get stops(){return stops}}}
test('speed derives only from current, accurate, fresh same GPS sample; no false zero or expired field',()=>{
 const s={at:10000,gps:{status:'OBSERVED',timestamp:8000,accuracyM:10,speedMps:5}};assert.equal(speedDisplay(s).text,'Vitesse GPS : 18,0 km/h');
 assert.equal(speedDisplay({...s,gps:{...s.gps,speedMps:0}}).text,'Vitesse GPS : 0,0 km/h');
 for(const g of [{timestamp:7999},{timestamp:10001},{speedMps:null},{speedMps:NaN},{speedMps:-1},{accuracyM:26},{status:'INACCURATE'}])assert.equal(speedDisplay({...s,gps:{...s.gps,...g}}).available,false);
 assert.equal(speedDisplay(null).text,'Vitesse GPS : —');
});
test('browser adapter only listens once, preserves event timestamp and no invented null vector; cleans up',()=>{
 let listener,added=0,removed=0;const win={DeviceMotionEvent:function(){},addEventListener(n,f){assert.equal(n,'devicemotion');listener=f;added++},removeEventListener(n,f){assert.equal(f,listener);listener=null;removed++}};let seen;
 const a=motionAdapter(win);a.start({reading:v=>seen=v,error:()=>assert.fail()});listener({timeStamp:123,accelerationIncludingGravity:{x:1,y:2,z:3}});assert.deepEqual(seen,{t:123,raw:[1,2,3]});listener({timeStamp:124});assert.deepEqual(seen,{t:124,raw:[undefined,undefined,undefined]});a.stop();a.stop();assert.equal(added,1);assert.equal(removed,1);
 win.DeviceMotionEvent.requestPermission=()=>{};assert.equal(motionAdapter(win),null);
});
test('no opt-in, no durable START, or not at rest means no subscription',async()=>{
 const h=harness();await h.sidecar.start(running,{atRest:true});assert.equal(h.starts,0);assert.equal(h.sidecar.arm({...arm,fixedMountDeclared:false}),false);assert.equal(h.sidecar.arm(arm),true);await h.sidecar.start({...running,durableStatus:null},{atRest:true});await h.sidecar.start(running,{atRest:false});assert.equal(h.starts,0)
});
test('exact verified START, single source, no export until same STOP and explicit user action',async()=>{
 const h=harness(),s=h.sidecar;s.arm(arm);await s.start(running,{atRest:true});await s.start(running,{atRest:true});assert.equal(h.starts,1);
 for(let t=0;t<=1000;t+=100)h.read(t);
 assert.equal(s.exportReport({atRest:true,explicit:true,id:running.activityId}),null);assert.equal(s.seal({...stopped,activityId:'other'},{atRest:true}),false);assert.equal(s.seal(running,{atRest:true}),false);
 s.endAtRest(stopped,{atRest:true});assert.equal(s.seal(stopped,{atRest:true}),true);assert.equal(h.stops,1);assert.equal(s.status().validWindows,1);
 assert.equal(s.exportReport({atRest:true,explicit:false,id:running.activityId}),null);assert.equal(s.exportReport({atRest:true,explicit:true,id:'other'}),null);
 const r=s.exportReport({atRest:true,explicit:true,id:running.activityId});assert.equal(r.report.grade,null);assert.equal(r.report.windows[0].valid,true);assert.equal(r.report.source,'accelerationIncludingGravity');assert.equal(r.activityId,running.activityId);
 assert.equal(s.acknowledgeExport(running.activityId),true);assert.equal(s.exportReport({atRest:true,explicit:true,id:running.activityId}),null);
});
test('pause or automatic interruption stops sidecar and never restarts; preserve partial report until STOP',async()=>{
 for(const state of ['PAUSED','INTERRUPTED','REVIEW']){const h=harness(),s=h.sidecar;s.arm(arm);await s.start(running,{atRest:true});for(let t=0;t<=1000;t+=100)h.read(t);s.observeOwner({...running,state,durableStatus:state});assert.equal(h.stops,1);await s.start(running,{atRest:true});assert.equal(h.starts,1);assert.equal(s.seal(stopped,{atRest:true}),true);assert.equal(s.exportReport({atRest:true,explicit:true,id:running.activityId}).ownerEnd,state)}
});
test('visibility, missing samples, unavailable sensor and discard are not false qualified observations',async()=>{
 const h=harness(),s=h.sidecar;s.arm(arm);await s.start(running,{atRest:true});h.hide();h.show();assert.equal(h.stops,1);assert.equal(s.seal(stopped,{atRest:true}),true);assert.equal(s.status().completedWindows,0);assert.equal(s.exportReport({atRest:true,explicit:true,id:running.activityId}).report.gradeQualified,false);s.discard();assert.equal(s.exportReport({atRest:true,explicit:true,id:running.activityId}),null);
 const missing=createFieldMotionSidecar({clock:()=>0,wallClock:()=>0,visible:()=>true,secure:()=>true,subscribeVisibility:()=>()=>{},adapterFactory:async()=>null});missing.arm(arm);await missing.start(running,{atRest:true});assert.equal(missing.status().observation.reason,'adapter-unavailable');
});

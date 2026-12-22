import test from 'node:test';import assert from 'node:assert/strict';import {createBrowserObservations} from './browser-observations.mjs';
test('one watch, exact native cap sidecar, no journal schema change, no stale/invalid cap',async()=>{
 const t=1800000000000;let now=t,callback,opened=0,closed=0,released=0;
 const source=createBrowserObservations({nav:{geolocation:{watchPosition(fn){callback=fn;opened++;return 1},clearWatch(id){assert.equal(id,1);closed++}},bluetooth:{getDevices:async()=>[]}},storage:{getItem:()=>null},visible:()=>true,monotonic:()=>0,clock:{capture:()=>({instantMs:t,monotonicMs:0}),check:()=>({instantMs:now})},lease:async()=>()=>{released++},makeChannel:()=>({run:async()=>{},view:()=>({})})});
 await source.start({explicit:true,atRest:true});const fix=(heading,timestamp=now)=>callback({timestamp,coords:{latitude:48,longitude:2,accuracy:3,altitude:100,altitudeAccuracy:3,speed:5,heading}});
 fix(90);let x=source.readWithHeading();assert.equal(x.event.gps.status,'OBSERVED');assert.equal(x.course.heading,90);assert.equal(x.course.sampleAt,x.event.at);assert.equal(x.course.timestamp,x.event.gps.timestamp);assert.equal('heading' in x.event.gps,false);assert.deepEqual(source.read(),x.event);
 now+=1000;fix(360);x=source.readWithHeading();assert.equal(x.course,null);assert.equal(x.event.gps.status,'OBSERVED');
 now+=1000;fix(0);assert.equal(source.readWithHeading().course.heading,0);fix(77,now-1000);assert.equal(source.readWithHeading().course.heading,0);
 now+=10000;assert.equal(source.readWithHeading().course,null);
 await source.stop();assert.deepEqual([opened,closed,released],[1,1,1]);
});

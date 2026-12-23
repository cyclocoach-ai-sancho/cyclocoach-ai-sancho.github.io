import test from 'node:test';
import assert from 'node:assert/strict';
import {createReceiptTimingFixture as create} from './receipt-timing-study.mjs';
import {HeartReader,CadenceReader} from '../../coach-route-forecast/session/field-legacy/h6g3g6c861-v4f-readers.mjs';
import {createBrowserObservations} from '../../native-activity/r32an/browser-observations.mjs';
import {createClock} from '../../clock/paris-clock-v1.mjs';
const W=1800000000000,anchor={instantMs:W,monotonicMs:0};
const hrs=(bpm=140)=>new DataView(Uint8Array.of(0,bpm).buffer);
const csc=(rev,ticks)=>{const a=new DataView(new ArrayBuffer(5));a.setUint8(0,2);a.setUint16(1,rev,true);a.setUint16(3,ticks,true);return a};
const position=(t=100)=>({timestamp:W+t,coords:{latitude:49,longitude:.25,accuracy:2,altitude:80,altitudeAccuracy:1,speed:6,heading:90}});
function make(){let now=0;const at=t=>{now=t},monotonic=()=>now,p=create({fixtureOnly:true,monotonic,clockUncertaintyMs:50}),h=p.wrapBleReader('heart',new HeartReader()),c=p.wrapBleReader('cadence',new CadenceReader());return {at,monotonic,p,h,c}}
const event=(t=100)=>({kind:'SAMPLE',at:W+t,gps:{status:'OBSERVED',timestamp:W+t,speedMps:6,altitudeM:80},heart:{status:'OBSERVED',timestamp:W+t,value:140},cadence:{status:'OBSERVED',timestamp:W+t,value:90}});
test('R35I explicit fixture-only monotonic clock and uncertainty',()=>{assert.throws(()=>create({monotonic:()=>0,clockUncertaintyMs:0}));assert.throws(()=>create({fixtureOnly:true,clockUncertaintyMs:0}))});
test('R35I original HRS callback to decoder, sample and fixture consumer',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);at(150);const ticket=p.sampleRead(event(100),anchor);at(200);const r=p.consume(ticket);
 assert.equal(r.fields.heart.receiptToConsumerMs,100);assert.equal(r.fields.heart.decodedToReadMs,50);assert.equal(r.fields.heart.readToConsumerMs,50);assert.equal(r.fields.heart.receiptAgeUpperMs,150);
 assert.equal(r.endToEndLatencyMs,null);assert.equal(r.physicalMeasurementAt,null);assert.equal(r.activationAuthorized,false);assert.equal(r.cadenceTarget,null);
 assert.throws(()=>p.consume(ticket));
});
test('R35I cached heart sample cannot count as new observation twice',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);
 assert.equal(p.consume(p.sampleRead(event(),anchor)).fields.heart.status,'FIXTURE-PHONE-PIPELINE-FRESH');
 at(200);assert.equal(p.consume(p.sampleRead(event(),anchor)).fields.heart.status,'REPEATED-ORIGINAL-NOT-NEW-EVIDENCE');
 assert.equal(p.summary().counts.heart.origins,1);
});
test('R35I same HRS timestamp not renewed by another packet',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);h.feed(hrs(141),100);assert.equal(p.consume(p.sampleRead(event(),anchor)).fields.heart.status,'NO-BOUND-RECEIPT');
});
test('R35I exact existing cadence decoder: changed crank event distinct from duplicate packet',()=>{
 const {p,c,at}=make();at(100);c.feed(csc(10,1000),100);at(800);c.feed(csc(11,1683),800);
 at(1200);c.feed(csc(11,1683),1200);
 assert.equal(c.packetAt,1200);assert.equal(c.eventAt,800);
 const r=p.consume(p.sampleRead(event(800),anchor));assert.equal(r.fields.cadence.receiptToConsumerMs,400);assert.equal(p.summary().counts.cadence.origins,1);assert.equal(p.summary().counts.cadence.repeated,1);
});
test('R35I invalid reader, reset and cached old event cannot restore receipt',()=>{
 const {p,h,c,at}=make();at(100);h.feed(hrs(),100);at(200);h.feed(new DataView(new ArrayBuffer(1)),200);assert.equal(p.consume(p.sampleRead(event(),anchor)).fields.heart.status,'NO-BOUND-RECEIPT');
 at(300);c.feed(csc(10,1000),300);at(1000);c.feed(csc(11,1683),1000);p.interrupt();at(1250);c.feed(csc(11,1683),1250);
 assert.equal(p.consume(p.sampleRead(event(1000),anchor)).fields.cadence.status,'NO-BOUND-RECEIPT');
});
test('R35I GPS callback timestamp distinct from epoch fix and shared per-field receipt',()=>{
 const {p,at}=make();let received=0;const cb=p.gpsCallback(()=>received++);at(100);cb(position(10));at(200);cb(position(10));at(300);
 const r=p.consume(p.sampleRead(event(10),anchor));assert.equal(received,2);assert.equal(r.fields.speed.receiptToConsumerMs,200);assert.equal(r.fields.altitude.receiptToConsumerMs,200);assert.equal(p.summary().counts.gps.origins,1);
 assert.equal(JSON.stringify(r).includes(String(W+10)),false);
});
test('R35I GPS error and old callback do not restore timing',()=>{
 const {p,at}=make();const cb=p.gpsCallback(()=>{});at(100);cb(position(10));p.gpsError();at(300);cb(position(10));
 assert.equal(p.consume(p.sampleRead(event(10),anchor)).fields.speed.status,'NO-BOUND-RECEIPT');
});
test('R35I cutoff exactly 2 seconds including declared uncertainty',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);at(150);const ticket=p.sampleRead(event(),anchor);at(2050);
 const r=p.consume(ticket);assert.equal(r.fields.heart.receiptAgeUpperMs,2000);assert.equal(r.fields.heart.status,'FIXTURE-PHONE-PIPELINE-STALE');
});
test('R35I mismatched journal epoch or GPS fix cannot be bound',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);p.gpsCallback(()=>{})(position(100));at(150);
 const r=p.consume(p.sampleRead(event(101),anchor));assert.equal(r.fields.heart.status,'NO-BOUND-RECEIPT');assert.equal(r.fields.speed.status,'NO-BOUND-RECEIPT');
});
test('R35I new receipt or interruption invalidates pending ticket',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);const ticket=p.sampleRead(event(),anchor);at(150);h.feed(hrs(),150);
 assert.equal(p.consume(ticket).fields.heart.status,'NO-BOUND-RECEIPT');const t=p.sampleRead(event(150),anchor);p.interrupt();assert.equal(p.consume(t).fields.heart.status,'NO-BOUND-RECEIPT');
});
test('R35I clock regression closes probe; stop does not stop or start hardware',()=>{
 const {p,h,at}=make();at(100);h.feed(hrs(),100);at(99);assert.throws(()=>p.sampleRead(event(),anchor),/CLOCK/);assert.equal(p.summary().status,'STOPPED');p.stop();assert.throws(()=>p.sampleRead(event(),anchor))
});
test('R35I actual R32AN browser-observations with fixture callbacks and actual decoders',async()=>{
 let time=0,fix,fixError,sessionAnchor;const channels={};const monotonic=()=>time;
 const p=create({fixtureOnly:true,monotonic,clockUncertaintyMs:50});
 const baseClock=createClock({wall:()=>W+time,monotonic});
 const clock={capture(){sessionAnchor=baseClock.capture();return sessionAnchor},check:a=>baseClock.check(a)};
 const nav={geolocation:{watchPosition(ok,bad){fix=p.gpsCallback(ok);fixError=()=>{p.gpsError();bad()};return 1},clearWatch(){}},bluetooth:{getDevices:async()=>[]}};
 const storage={getItem:()=>null};
 const makeChannel=kind=>{
  const reader=p.wrapBleReader(kind,kind==='heart'?new HeartReader():new CadenceReader());
  const ch={reader,run:async()=>{},view(){const m=reader.read(time);return {linked:true,valid:m.valid,value:kind==='heart'?m.bpm:m.rpm}}};channels[kind]=ch;return ch
 };
 const source=createBrowserObservations({nav,storage,visible:()=>true,monotonic,clock,lease:async()=>()=>{},makeChannel});
 await source.start({explicit:true,atRest:true});
 time=100;fix(position(100));channels.heart.reader.feed(hrs(),100);channels.cadence.reader.feed(csc(10,1000),100);
 time=800;channels.cadence.reader.feed(csc(11,1683),800);fix(position(800));
 time=900;const ticket=p.sampleRead(source.read(),sessionAnchor);time=950;const r=p.consume(ticket);
 assert.equal(r.fields.heart.receiptToConsumerMs,850);assert.equal(r.fields.cadence.receiptToConsumerMs,150);assert.equal(r.fields.speed.receiptToConsumerMs,150);
 fixError();assert.equal(p.consume(p.sampleRead(source.read(),sessionAnchor)).fields.altitude.status,'NO-BOUND-RECEIPT');
 p.stop();await source.stop();assert.equal(source.status().state,'IDLE');
});

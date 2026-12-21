import test from 'node:test';import assert from 'node:assert/strict';
import {parisDay,parisStamp,addCivilDays,nextForecastHour,createClock} from './paris-clock-v1.mjs';
import {horizon} from '../context-migration/legacy/banc-r11n-disponibilites/availability.mjs';
const ms=Date.parse;
test('Sunday/Monday Paris midnight and New Year, not UTC midnight',()=>{
 for(const [t,expected] of [['2026-12-20T22:59:59.999Z','2026-12-20'],['2026-12-20T23:00:00Z','2026-12-21'],['2026-12-31T23:00:00Z','2027-01-01'],['2026-03-29T21:59:59.999Z','2026-03-29'],['2026-03-29T22:00:00Z','2026-03-30']]){
  assert.equal(parisDay(ms(t)),expected);assert.equal(horizon(ms(t)).asOf,expected);
 }
 assert.equal(horizon(ms('2026-12-20T23:00:00Z')).monday,'2026-12-21');
 assert.equal(addCivilDays('2026-12-31',1),'2027-01-01');
 assert.equal(addCivilDays('2028-02-28',1),'2028-02-29');
 assert.equal(addCivilDays('2028-02-29',1),'2028-03-01');
});
test('spring DST skips 02:00, one elapsed minute is one actual minute',()=>{
 const a=parisStamp(ms('2026-03-29T00:59:00Z')),b=parisStamp(ms('2026-03-29T01:00:00Z'));
 assert.equal(a.time,'01:59:00');assert.equal(b.time,'03:00:00');assert.notEqual(a.offset,b.offset);
 assert.equal(b.instantMs-a.instantMs,60000);
 assert.equal(nextForecastHour(a.instantMs),b.instantMs);
});
test('autumn repeated 02:30 remains distinguishable by offset/instant',()=>{
 const a=parisStamp(ms('2026-10-25T00:30:00Z')),b=parisStamp(ms('2026-10-25T01:30:00Z'));
 assert.equal(a.time,b.time);assert.notEqual(a.offset,b.offset);assert.equal(b.instantMs-a.instantMs,3600000);
 assert.equal(nextForecastHour(a.instantMs),ms('2026-10-25T01:00:00Z'));
});
test('civil day does not equal 24 elapsed hours at DST boundaries',()=>{
 assert.equal(addCivilDays('2026-03-29',1),'2026-03-30');assert.equal(addCivilDays('2026-10-25',1),'2026-10-26');
 assert.equal(parisDay(ms('2026-03-29T22:00:00Z')),'2026-03-30');
 assert.equal(parisDay(ms('2026-10-25T22:59:59Z')),'2026-10-25');
 assert.equal(parisDay(ms('2026-10-25T23:00:00Z')),'2026-10-26');
});
test('invalid wall clock and malformed civil input rejected',()=>{
 for(const t of [NaN,Infinity,0.5,8640000000000001])assert.throws(()=>parisDay(t),/HORLOGE/);
 for(const d of ['2026-02-30','2026-2-01','0000-01-01','2026-13-01'])assert.throws(()=>addCivilDays(d,1),/HORLOGE/);
 assert.throws(()=>createClock({monotonic:()=>NaN}).capture(),/MONOTONE/);
});
test('clock injected, monotonic elapsed stable across midnight and DST; old day refused when required',()=>{
 let wall=ms('2026-12-20T22:59:59Z'),mono=100;
 const c=createClock({wall:()=>wall,monotonic:()=>mono});
 assert.equal(c.today(),'2026-12-20');assert.equal(c.tomorrow(),'2026-12-21');const at=c.capture();
 wall+=1000;mono+=1000;
 assert.equal(c.check(at).elapsedMs,1000);assert.equal(c.today(),'2026-12-21');assert.throws(()=>c.check(at,{sameDay:true}),/JOUR-CHANGE/);
 wall=ms('2026-03-29T00:59:59Z');mono=2000;const spring=c.capture();wall+=1000;mono+=1000;assert.equal(c.check(spring,{sameDay:true}).elapsedMs,1000);
});
test('clock jumps, backwards and forged/foreign snapshots rejected',()=>{
 let wall=ms('2026-12-21T11:00:00Z'),mono=100;
 const c=createClock({wall:()=>wall,monotonic:()=>mono}),at=c.capture();
 wall+=3600000;mono+=1000;assert.throws(()=>c.check(at),/DISCONTINUE/);
 wall=at.instantMs-1;assert.throws(()=>c.check(at),/DISCONTINUE/);
 wall=at.instantMs;mono=99;assert.throws(()=>c.check(at),/DISCONTINUE/);
 assert.throws(()=>c.check({...at}),/REFERENCE/);
});

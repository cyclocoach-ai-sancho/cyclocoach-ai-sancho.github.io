import test from 'node:test';import assert from 'node:assert/strict';
import {createClock} from './paris-clock-v1.mjs';
import {createClockedContext} from './clocked-context-v1.mjs';
import {baseline} from '../coach-availability/state.mjs';
import {fixtureTrace} from '../coach-route-weather/view.mjs';
import {FIELDS,UNITS} from '../coach-weather-context/legacy/h6g3e1-weather.mjs';
const ms=Date.parse,seed=()=>baseline({schema:'R22G-private-context-v1',availability:{value:null}},'a'.repeat(64));
function make(t){let wall=ms(t),mono=0;const clock=createClock({wall:()=>wall,monotonic:()=>mono});return {context:createClockedContext({clock}),tick:(elapsed,wallElapsed=elapsed)=>{mono+=elapsed;wall+=wallElapsed}}}
const command=(day,selected)=>({explicit:true,expectedRevision:0,asOf:day,week:0,selected});
const ref={schema:'R27G-speed-reference-v1',activationAuthorized:false,speed:20,days:3,referenceDate:null};
const items=()=>[{id:'A',item:fixtureTrace()},{id:'B',item:{...fixtureTrace(),segments:[fixtureTrace().segments[0].slice().reverse()]}}];
const consent=p=>({explicit:true,revisions:p.rows.map(r=>[r.id,r.revision])});
const view={roadCandidateIds:['A','B'],profileChoiceIds:['B'],activationAuthorized:false,navigationAuthorized:false};
function weather(p){const time=p.rows[0].start/1000,hourly={time:[time,time+3600]},hourly_units={time:'unixtime'},vals=[15,15,0,0,0,20,0,25];FIELDS.forEach((k,i)=>{hourly[k]=[vals[i],vals[i]];hourly_units[k]=UNITS[i]});return new Response(JSON.stringify({latitude:48,longitude:2,hourly,hourly_units}),{headers:{'content-type':'application/json'}})}
test('availability commit crosses Paris midnight: refuses stale command without state mutation',()=>{
 const {context,tick}=make('2026-12-20T22:59:59Z'),s=seed(),v=context.availability(s,s,null),c=command('2026-12-20',['2026-12-20']);
 tick(1000);assert.throws(()=>context.applyAvailability(v,s,s,c),/JOUR-CHANGE/);
 const n=context.availability(s,s,null);assert.equal(n.asOf,'2026-12-21');
 const u=context.applyAvailability(n,s,s,command('2026-12-21',['2026-12-21']));assert.equal(u.revision,1);assert.equal(s.revision,0);
});
test('availability commit refuses jump, fake view and stale revision, preserves input',()=>{
 const {context,tick}=make('2026-12-31T11:00:00Z'),s=seed(),v=context.availability(s,s,null),c=command('2026-12-31',['2026-12-31']);
 const u=context.applyAvailability(v,s,s,c);assert.throws(()=>context.applyAvailability(v,u,s,c),/COMMANDE/);
 assert.throws(()=>context.applyAvailability({...v},s,s,c),/REFERENCE/);tick(1000,3600000);
 assert.throws(()=>context.applyAvailability(v,s,s,c),/DISCONTINUE/);assert.equal(s.revision,0);
});
test('actual weather adapter: common UTC slots across DST, consent, no sporting activation',async()=>{
 for(const t of ['2026-03-29T00:30:00Z','2026-10-25T00:30:00Z']){
  const {context,tick}=make(t);const p=await context.prepareWeather(items(),ref);assert.equal(p.rows.length,2);
  assert.equal(p.rows[0].start,p.rows[1].start);assert.equal(p.rows[0].start,ms(t)+1800000);
  let calls=0;const vals=await context.fetchWeather(p,consent(p),{fetcher:async()=>{calls++;return weather(p)}});
  assert.equal(calls,2);assert.equal(context.reviewWeather(p,vals,view).complete,true);assert.equal(context.activationAuthorized,false);assert.equal(context.navigationAuthorized,false);
  tick(16*60000);assert.equal(context.reviewWeather(p,vals,view).complete,false);
 }
});
test('midnight since preparation, invalid consent and clock jumps prevent requests',async()=>{
 const {context,tick}=make('2026-12-20T22:59:50Z');const p=await context.prepareWeather(items(),ref);let calls=0;
 const options={fetcher:async()=>{calls++;return weather(p)}};
 await assert.rejects(context.fetchWeather(p,{explicit:false},options),/CONSENTEMENT/);
 tick(10000);await assert.rejects(context.fetchWeather(p,consent(p),options),/JOUR-CHANGE/);assert.equal(calls,0);
 const b=make('2026-12-21T11:30:00Z'),q=await b.context.prepareWeather(items(),ref);b.tick(1000,300000);
 await assert.rejects(b.context.fetchWeather(q,consent(q),options),/DISCONTINUE/);assert.equal(calls,0);
});
test('clock shift during provider reply invalidates whole batch',async()=>{
 const {context,tick}=make('2026-12-21T11:30:00Z'),p=await context.prepareWeather(items(),ref);let calls=0;
 await assert.rejects(context.fetchWeather(p,consent(p),{fetcher:async()=>{if(++calls===1)tick(1000,300000);return weather(p)}}),/DISCONTINUE/);
 assert.ok(calls>=1);
});

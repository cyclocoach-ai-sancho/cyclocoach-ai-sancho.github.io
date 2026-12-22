import test from 'node:test';import assert from 'node:assert/strict';
import {createPassiveObserver,exactTrace} from './passive-observer.mjs';
import {normalizeSample} from '../r32r/journal.mjs';
import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildIndex} from '../../coach-route-road-review/view.mjs';
const base=forward(48,2),loc=(m,y=0)=>({...inverse(base[0]+m,base[1]+y),ele:100+Math.max(0,Math.min(600,m-200))*.05});
const pts=Array.from({length:15},(_,i)=>loc(i*100)),item={type:'trace',segments:[pts]},digest='a'.repeat(64),id='test-activity',t=1800000000000;
const header=(count,status='RECORDING')=>({id,count,status,startAt:t});
function sample(i,m,opts={}){const p=loc(m);return normalizeSample({at:t+i*1000,position:opts.absent?null:{timestamp:t+(opts.gpsAt??i)*1000,coords:{latitude:p.lat,longitude:p.lon,accuracy:opts.accuracy??3,altitude:p.ele,altitudeAccuracy:3,speed:10}}})}
const graph={nodes:new Map([...pts,loc(300,100)].map((p,i)=>[i+1,p])),edges:[...pts.slice(1).map((_,i)=>({from:i+1,to:i+2,wayId:1})),{from:4,to:16,wayId:2}],routingAuthorized:false,routeGuidanceActive:false};
const prepared={trace:item,index:buildIndex(graph),source:'imported',sourceRevision:'R29A5',verified:true,navigationAuthorized:false};
test('live observer consumes one durable event per sequence, no directions/targets, exact prepared map',()=>{
 const o=createPassiveObserver({item,source:'imported',prepared,contextDigest:digest});o.start(header(1),{contextDigest:digest});
 for(let i=1;i<=111;i++)o.accept(sample(i,(i-1)*10),header(i+1));
 const v=o.summary();assert.equal(v.routeStatus,'CARTE-PREPAREE-EXACTE');assert.equal(v.usable,111);assert.ok(v.junctions.projectedPassages>=1);assert.equal(v.altitude.entries,1);assert.equal(v.cadenceTarget,null);assert.equal(v.navigationAuthorized,false);assert.equal(v.voiceAllowed,false);
 const frame=o.frame(320,180);assert.equal(frame.roadMap,true);assert.ok(frame.trace.length>0);assert.ok(frame.roads.length>0);assert.equal(v.physicalScreenObserved,false);
 o.accept({kind:'STOP',at:t+112000},header(113,'STOPPED'));assert.equal(o.frame(320,180),null);assert.equal(o.summary().progressM,null);
});
test('GPX without exact prepared map is trace only, no junction or road claim',()=>{
 const different=structuredClone(item);different.segments[0][3].ele+=1;assert.equal(exactTrace(item,different),false);
 const o=createPassiveObserver({item,source:'imported',prepared:{...prepared,trace:different},contextDigest:digest});o.start(header(1),{contextDigest:digest});o.accept(sample(1,0),header(2));
 assert.equal(o.summary().routeStatus,'TRACE-SEULE');assert.equal(o.summary().junctions,null);const f=o.frame(320,180);assert.equal(f.roadMap,false);assert.equal(f.roads.length,0);assert.ok(f.trace.length>0);
});
test('no course/position invented after stale, missing, pause, hidden or sequence break',()=>{
 const o=createPassiveObserver({item,source:'imported',contextDigest:digest});o.start(header(1),{contextDigest:digest});o.accept(sample(1,0),header(2));o.accept(sample(2,0,{gpsAt:1}),header(3));assert.equal(o.summary().usable,1);assert.equal(o.summary().repeated,1);
 o.accept(sample(3,10,{absent:true}),header(4));assert.equal(o.frame(320,180),null);o.accept(sample(4,20),header(5));assert.ok(o.frame(320,180));o.accept({kind:'PAUSE',at:t+5000},header(6,'PAUSED'));assert.equal(o.frame(320,180),null);
 o.accept({kind:'RESUME',at:t+6000},header(7));o.accept(sample(7,30),header(8));assert.ok(o.frame(320,180));o.stopView(t+7000,'ECRAN-MASQUE');assert.equal(o.frame(320,180),null);
 o.accept(sample(8,40),header(10));assert.equal(o.summary().reason,'JOURNAL-DISCONTINU');assert.equal(o.frame(320,180),null);
});
test('wrong reservation or recovered activity cannot silently reuse route; free GPS position only',()=>{
 const o=createPassiveObserver({item,source:'imported',prepared,contextDigest:digest});o.start(header(1),{contextDigest:'b'.repeat(64)});o.accept(sample(1,0),header(2));assert.equal(o.summary().routeStatus,'CONTEXTE-DIFFERENT');assert.equal(o.frame(320,180).trace.length,0);
 const r=createPassiveObserver({item,source:'imported',prepared,contextDigest:digest});r.recover(header(10,'INTERRUPTED'));r.accept({kind:'RESUME',at:t+1000},header(11));r.accept(sample(2,10),header(12));assert.equal(r.summary().routeStatus,'REPRISE-TRACE-NON-RECHARGEE');assert.equal(r.frame(320,180).trace.length,0);
 const free=createPassiveObserver();free.start(header(1),null);free.accept(sample(1,0),header(2));assert.equal(free.summary().routeStatus,'SANS-PARCOURS');assert.equal(free.summary().junctions,null);assert.equal(free.frame(320,180).roads.length,0);
});
test('unsupported trace does not prevent GPS journal observation',()=>{
 const o=createPassiveObserver({item:{type:'trace',segments:[[loc(0),loc(2000)]]},source:'imported',contextDigest:digest});o.start(header(1),{contextDigest:digest});o.accept(sample(1,0),header(2));assert.equal(o.summary().routeStatus,'TRACE-NON-OBSERVABLE');assert.equal(o.summary().usable,1);
});
test('at-rest preview has no invented GPS point; three zoom widths and overview',()=>{
 const o=createPassiveObserver({item,source:'imported',prepared,contextDigest:digest});
 for(const width of [300,600,1200]){const f=o.previewFrame(320,180,width);assert.equal(f.point,null);assert.equal(f.preview,true);assert.ok(f.trace.length>0)}
 const all=o.previewFrame(320,180,600,true);assert.equal(all.overview,true);assert.equal(all.point,null);assert.equal(all.roadMap,false);assert.equal(all.trace.length,14);
});
test('native cap only from same durable sample; transient sidecar never a journal field',()=>{
 const o=createPassiveObserver();o.start(header(1),null);
 for(let i=1;i<=5;i++){const event=sample(i,i*10),g=event.gps;assert.equal('heading' in g,false);o.accept(event,header(i+1),{sampleAt:event.at,timestamp:g.timestamp,lat:g.lat,lon:g.lon,accuracyM:g.accuracyM,speedMps:g.speedMps,heading:90})}
 assert.ok(o.summary().course.nativeFixes>0);assert.equal(o.frame(320,180).courseSource,'native');assert.ok(Number.isFinite(o.frame(320,180).relativeArrow));assert.equal(o.summary().course.rawCourseRetained,false);
 const x=sample(6,60),g=x.gps,before=o.summary().course.nativeFixes;o.accept(x,header(7),{sampleAt:x.at-1,timestamp:g.timestamp,lat:g.lat,lon:g.lon,accuracyM:g.accuracyM,speedMps:g.speedMps,heading:90});assert.equal(o.summary().course.nativeFixes,before);
 o.accept(sample(7,70,{absent:true}),header(8));assert.equal(o.frame(320,180),null);
});

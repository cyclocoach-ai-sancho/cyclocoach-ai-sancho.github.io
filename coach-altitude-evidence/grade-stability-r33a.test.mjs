import test from 'node:test';import assert from 'node:assert/strict';
import {createGradeStability,estimateWindow,geometryRuns,windowSamples,studyPolicy,pilotCandidate} from './grade-stability-r33a.mjs';
const sample=(grade,radius=.05,continuous=true)=>({grade,lower:grade-radius,upper:grade+radius,meters:20,continuous});
const create=()=>createGradeStability({minMeters:40,margin:.15});
test('D72 raw threshold unchanged; exact zero and signed quasi-flat distinct; no target or voice',()=>{
 const x=create();for(const [v,kind,band] of [[1,'MONTEE',2],[0,'PLAT-0',1],[-1,'DESCENTE',0],[.99,'QUASI-PLAT-POSITIF',1],[-.99,'QUASI-PLAT-NEGATIF',1]]){
  const r=x.accept(sample(v));assert.equal(r.rawKind,kind);assert.equal(r.rawBand,band);assert.equal(r.cadenceTarget,null);assert.equal(r.voiceAllowed,false);assert.equal(r.qualified,false);assert.equal(r.activationAuthorized,false);assert.equal(r.navigationAuthorized,false);
 }
});
test('uncertainty touching threshold means never stable there, including exact threshold',()=>{
 const x=create();for(const v of [.95,1,1.05])assert.equal(x.accept(sample(v,.1)).status,'CLASSE-INCERTAINE');
 const pending=x.accept(sample(0,.1));assert.equal(pending.status,'CONFIRMATION-EN-COURS');assert.equal(pending.presentationStatus,'CLASSE-INCERTAINE');assert.equal(x.accept(sample(0,.1)).displayBand,1);
});
test('hysteresis plus consecutive distance; contradictory value cannot show old class',()=>{
 const x=create();x.accept(sample(.5));assert.equal(x.accept(sample(.5)).displayBand,1);
 assert.equal(x.accept(sample(1.1)).status,'CLASSE-INCERTAINE');
 assert.equal(x.accept(sample(1.4)).displayBand,null);
 assert.equal(x.accept(sample(.99)).displayBand,null);
 assert.equal(x.accept(sample(1.4)).status,'CONFIRMATION-EN-COURS');
 let r=x.accept(sample(1.4));assert.equal(r.displayBand,2);assert.equal(r.confirmedChange,true);
 assert.equal(x.accept(sample(1.4)).confirmedChange,false);
});
test('symmetric hysteresis for descent and recovery; no stale display on loss',()=>{
 const x=create();x.accept(sample(0));x.accept(sample(0));
 assert.equal(x.accept(sample(-1.1)).status,'CLASSE-INCERTAINE');
 assert.equal(x.accept(sample(-1.5)).status,'CONFIRMATION-EN-COURS');
 assert.equal(x.accept(sample(-1.5)).displayBand,0);
 assert.equal(x.accept({grade:null,meters:20}).status,'INDISPONIBLE');
 assert.equal(x.accept(sample(-1.5)).displayBand,null);
 assert.equal(x.accept({grade:-1.5,lower:-1.4,upper:-1.6,meters:20}).status,'INDISPONIBLE');
});
test('gap resets anchor and persistence, repeated uncertainty blanks immediately and requires reacquisition',()=>{
 const x=create();x.accept(sample(1.5));x.accept(sample(1.5));
 assert.equal(x.accept(sample(1.02)).displayBand,null);
 assert.equal(x.accept(sample(1.5)).displayBand,null);
 assert.equal(x.accept(sample(1.5,.05,false)).displayBand,null);
 assert.equal(x.accept(sample(1.5)).displayBand,2);
});
test('upper thresholds use same cautious display guard',()=>{
 const x=create();x.accept(sample(2));x.accept(sample(2));
 assert.equal(x.accept(sample(2.5)).status,'CLASSE-INCERTAINE');
 assert.equal(x.accept(sample(2.6,.01)).displayBand,null);
 assert.equal(x.accept(sample(3)).displayBand,null);
 assert.equal(x.accept(sample(3)).displayBand,3);
});
test('window proxy quantization and half disagreement separate from truth',()=>{
 assert.deepEqual(estimateWindow({start:0,mid:.4,end:.8,windowMeters:40}),{grade:2,lower:1.5,upper:2.5,radius:.5,uncertaintyQualified:false});
 assert.ok(estimateWindow({start:0,mid:0,end:2,windowMeters:100}).radius>=2);
 assert.equal(estimateWindow({start:null,mid:0,end:10,windowMeters:100}),null);
});
test('geometry refuses missing altitude/distance, duplicate timestamps, pauses and no bridge',()=>{
 const r=[{time:0,distance:0,alt:0},{time:1,distance:10,alt:1},{time:2,distance:20,alt:null},{time:3,distance:30,alt:3},{time:20,distance:40,alt:4},{time:21,distance:50,alt:5},{time:21,distance:60,alt:6},{time:22,distance:70,alt:7},{time:23,distance:80,alt:8},{time:24,distance:null,alt:9}];
 const g=geometryRuns(r);assert.equal(g.runs.length,2);assert.equal(g.acceptedMeters,20);
});
test('fixed distance windows exact on linear grade and no extrapolation',()=>{
 const r=[{s:0,z:100},{s:25,z:100.5},{s:60,z:101.2},{s:80,z:101.6},{s:95,z:101.9}];
 const w=windowSamples(r,{windowMeters:40});assert.equal(w.length,3);for(const x of w)assert.ok(Math.abs(x.grade-2)<1e-8);
 assert.equal(windowSamples(r,{windowMeters:100}).length,0);
});
test('study candidate grid frozen, invalid config refusal',()=>{
 assert.deepEqual(studyPolicy.windows,[40,60,80,100]);assert.deepEqual(pilotCandidate,{windowMeters:100,stepMeters:20,minMeters:40,margin:.15,qualified:false});assert.equal(studyPolicy.minimumReduction,.3);
 assert.throws(()=>createGradeStability({minMeters:39,margin:.15}));
});

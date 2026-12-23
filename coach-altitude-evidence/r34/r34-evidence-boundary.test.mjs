// R34R: cross-contract evidence boundary, regression only. Physical R34P
// counts are NOT sensor frames; all synthetic samples stay fixture-only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDuraFusionReplay,liveDuraAvailability} from './dura-source-arbiter.mjs';
import {normalizeSample} from '../../native-activity/r32r/journal.mjs';
import {coarseBand,createCoarseDiagnostic,liveSourcePolicy} from './coarse-grade.mjs';
import {analysisBand,labels} from '../grade-analysis-policy-v2.mjs';
import {reviewDedicatedOrigin} from '../../startup/origin-continuity-r34d.mjs';
const modes=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS'];
const at=1800000000000;
const report=Object.freeze({status:'WINDOW-COMPLETE',observedNotificationCount:2,
 observationWindowMs:45000,channels:[{label:'Nordic UART',count:0},
 {label:'Canal 2',count:2,minBytes:4,maxBytes:4,totalBytes:8,firstMs:950,lastMs:2420,maxGapMs:1470},
 {label:'Canal 3',count:0}],liveTelemetryEstablished:false,gradeAvailable:false,coachActivationAllowed:false});
function sample(i,gps=true){const t=at+i*1000;return normalizeSample({
 at:t,position:gps?{timestamp:t,coords:{latitude:48,longitude:2,accuracy:3,altitude:123,altitudeAccuracy:5,speed:10}}:null,
 heart:{linked:true,valid:true,value:130,timestamp:t},cadence:{linked:true,valid:true,value:90,timestamp:t}})}
const replay=mode=>createDuraFusionReplay({mode,explicit:true,fixtureOnly:true});
for(const mode of modes){
 test(mode+' — real diagnostic metadata cannot become a DURA sensor frame or cadence target',()=>{
  const r=replay(mode);
  assert.throws(()=>r.select({source:'DURA-LIVE',explicit:true,atRest:true}),/SELECTION/);
  r.select({source:'DURA-FIXTURE',explicit:true,atRest:true,sessionEpoch:'not-production'});
  const e=sample(1),copy=structuredClone(e);
  const x=r.read(e,{fixtureFrame:report});
  assert.equal(x.telemetryStatus,'HOLD-RESELECT-AT-REST');
  assert.equal(x.observations.grade.value,null);
  assert.equal(x.cadenceTarget,null);assert.equal(x.gradeQualified,false);assert.equal(x.voiceAllowed,false);
  assert.equal(x.activationAuthorized,false);assert.equal(x.navigationSource,'PHONE-GPS');
  assert.equal(x.navigationFix.lat,48);assert.deepEqual(e,copy);
  const y=r.read(sample(2,false));assert.equal(y.navigationFix,null);assert.equal(y.cadenceTarget,null);
 });
 test(mode+' — direct Polar/Wahoo fallback stays available and phone GPX/GPS remains independent',()=>{
  const r=replay(mode);
  r.select({source:'DIRECT',explicit:true,atRest:true,sessionEpoch:null});
  const x=r.read(sample(1),{fixtureFrame:report});
  assert.equal(x.observations.heart.value,130);assert.equal(x.observations.heart.source,'POLAR-DIRECT');
  assert.equal(x.observations.cadence.value,90);assert.equal(x.observations.cadence.source,'WAHOO-DIRECT');
  assert.equal(x.observations.grade.value,null);assert.equal(x.cadenceTarget,null);
  assert.equal(x.navigationSource,'PHONE-GPS');assert.equal(x.navigationFix.altitudeM,123);
 });
}
test('coarse descriptive grouping keeps D72 eight analysis bands, signed near-flat and silence',()=>{
 assert.equal(labels.length,8);
 for(const [g,kind,band] of [[-1,'DESCENTE',0],[-.6,'QUASI-PLAT-NEGATIF',1],[0,'PLAT-0',1],[.6,'QUASI-PLAT-POSITIF',1],[1,'MONTEE',2],[11,'MONTEE',7]]){
  const q=analysisBand(g);assert.equal(q.kind,kind);assert.equal(q.band,band);assert.equal(q.cadenceTarget,null);
 }
 const ambiguous=coarseBand({grade:1,lower:.5,upper:1.5});assert.equal(ambiguous.state,null);
 const d=createCoarseDiagnostic(),input={grade:5,lower:4.7,upper:5.3,windowM:100,stepM:20,continuous:true,source:'GPS-ALTITUDE-INDICATIVE'};
 d.accept(input);const p=d.accept(input);assert.equal(p.state,'MONTEE');assert.equal(p.cadenceTarget,null);
 assert.equal(d.accept({...input,continuous:false}).state,null);
 assert.equal(d.accept(input).state,null);
 for(const mode of modes){const x=liveSourcePolicy(mode);assert.equal(x.gradeQualified,false);assert.equal(x.cadenceTarget,null);assert.equal(x.voiceAllowed,false)}
 assert.equal(liveDuraAvailability().realProtocolAvailable,false);
});
test('published test origin is shared with older banks and cannot admit product data',()=>{
 const origin='https://cyclocoach-ai-sancho.github.io';
 const x=reviewDedicatedOrigin({candidateOrigin:origin,bankOrigins:[origin]});
 assert.equal(x.status,'SHARED-WITH-BANK');assert.equal(x.dataAdmissionAllowed,false);
 assert.equal(x.productionActivationAuthorized,false);
 const y=reviewDedicatedOrigin({candidateOrigin:origin+'/app/',bankOrigins:[origin]});
 assert.equal(y.status,'ORIGIN-NOT-CANONICAL');assert.equal(y.dataAdmissionAllowed,false);
});

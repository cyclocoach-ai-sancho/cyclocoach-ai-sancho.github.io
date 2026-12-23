import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSavedDirectTelemetry as review} from './post-ride-review.mjs';
import {fitFixture,makeJournal,sampleEvents,START,ID} from '../../native-activity/r32w/fixtures.mjs';
import {beginJournal,appendJournal} from '../../native-activity/r32r/journal.mjs';
const opt={explicit:true,atRest:true,mode:'FREE-GPS'};
async function modified(edit){
 const x=await beginJournal(ID,START,{provenance:'FIXTURE'});let header=x.header;const rows=[x.row],events=sampleEvents().map((e,i)=>edit(e,i));events.push({kind:'STOP',at:START+181000});
 for(let i=0;i<events.length;i+=60){const y=await appendJournal(header,events.slice(i,i+60));header=y.header;rows.push(...y.rows)}
 return {header,rows}
}
test('R35H actual R32 sealed fixture + exact original FIT: all four fields compared without qualification',async()=>{
 const j=await makeJournal(),raw=fitFixture(),before=raw.slice(),saved=structuredClone(j),r=await review(j,raw,opt);
 assert.equal(r.status,'DESCRIPTIVE-POST-STOP');assert.equal(r.matchStatus,'CONCORDANCE-CANDIDATE');assert.equal(r.fixture,true);
 for(const field of ['heart','cadence','speed','altitude']){assert.ok(r.fields[field].pairs>=170);assert.equal(r.fields[field].pairedValuesWithinPilot,true)}
 assert.ok(Math.abs(r.fields.speed.bias)<.00001);assert.equal(r.fields.speed.unit,'m/s');
 assert.equal(r.grade,null);assert.equal(r.gradeQualified,false);assert.equal(r.endToEndLatencyVerified,false);assert.equal(r.packetLossMeasured,false);assert.equal(r.duraDeviceIdentityVerified,false);assert.equal(r.cadenceTarget,null);
 assert.deepEqual(raw,before);assert.deepEqual(j,saved);assert.equal(r.counters.fullDistanceCompared,false);
});
test('R35H mismatch values visible, signed phone-minus-FIT and no activation',async()=>{
 const r=await review(await makeJournal({hr:145,cadence:95,grade:5}),fitFixture({hr:130,cadence:90,grade:3}),opt);
 assert.equal(r.fields.heart.bias,15);assert.equal(r.fields.cadence.bias,5);assert.equal(r.fields.heart.pairedValuesWithinPilot,false);assert.equal(r.activationAuthorized,false);assert.equal(r.grade,null);
});
test('R35H missing sensors or vertical accuracy do not create measurements',async()=>{
 const r=await review(await makeJournal({hr:null,cadence:null,missingAltitude:true}),fitFixture(),opt);
 for(const f of ['heart','cadence','altitude']){assert.equal(r.fields[f].pairs,0);assert.equal(r.fields[f].missingOrUnusable,r.fields[f].eligibleRollingSampleEvents);assert.equal(r.fields[f].p50Absolute,null)}
 assert.ok(r.fields.speed.pairs>=170);
 const j=await modified(e=>({...e,gps:{...e.gps,altitudeAccuracyM:null}}));
 assert.equal((await review(j,fitFixture(),opt)).fields.altitude.pairs,0);
});
test('R35H wrong original activity cannot produce comparisons',async()=>{
 const j=await makeJournal();
 for(const raw of [fitFixture({start:START+86400000}),fitFixture({offset:.1})]){const r=await review(j,raw,opt);assert.equal(r.status,'MATCH-REVIEW');assert.equal(r.fields,null);assert.equal(r.counters,null)}
});
test('R35H explicit at-rest consent, FREE-GPS and STOP required',async()=>{
 const j=await makeJournal(),raw=fitFixture();
 for(const x of [{atRest:false},{explicit:false},{mode:'FREE-GPX'}])await assert.rejects(review(j,raw,{...opt,...x}),/CONSENT/);
 await assert.rejects(review(await makeJournal({stop:false}),raw,opt),/STOP/);
});
test('R35H original CRC and journal chain tampering fail closed',async()=>{
 const j=await makeJournal(),bad=fitFixture();bad[20]^=1;await assert.rejects(review(j,bad,opt),/CRC/);
 const copy=structuredClone(j);copy.rows[1].event.heart.value=145;await assert.rejects(review(copy,fitFixture(),opt),/DIGEST/);
});
test('R35H confirmed zero cadence is compared, missing and stale not zero',async()=>{
 const j=await modified(e=>({...e,cadence:{status:'OBSERVED',timestamp:e.at,value:0,zeroConfirmed:true}}));
 const r=await review(j,fitFixture({cadence:0}),opt);assert.ok(r.fields.cadence.pairs>=170);assert.equal(r.fields.cadence.bias,0);
});
test('R35H repeated original not counted twice and conflict invalidates original',async()=>{
 let prior;
 const j=await modified((e,i)=>{
  if(i===9)prior=e.heart;
  if(i===10)return {...e,heart:{...prior}};
  if(i===11)return {...e,heart:{...prior,value:135}};
  return e
 });
 const r=await review(j,fitFixture(),opt),h=r.fields.heart;
 assert.equal(h.repeatedEligibleEvents,1);assert.equal(h.recordedAgeTooOld,1);assert.equal(h.conflictingOriginals,1);assert.equal(h.bias,0);assert.ok(h.distinctEligibleOriginals<h.eligibleRollingSampleEvents);
});
test('R35H missing FIT metrics retain denominator, no invented zero',async()=>{
 const r=await review(await makeJournal(),fitFixture({edit:p=>({...p,hr:null,cadence:null,alt:null})}),opt);
 for(const f of ['heart','cadence','altitude']){assert.equal(r.fields[f].pairs,0);assert.ok(r.fields[f].missingOrInvalidFitValue>=170);assert.equal(r.fields[f].bias,null)}
});
test('R35H report emits neither raw coordinates nor raw measures, and has no notification denominator',async()=>{
 const r=await review(await makeJournal(),fitFixture(),opt),json=JSON.stringify(r);
 assert.equal(json.includes('"lat"'),false);assert.equal(json.includes('"lon"'),false);assert.equal(json.includes('"nativeId"'),false);
 assert.equal(r.packetLossReviewStatus,'UNAVAILABLE-NO-EXPECTED-NOTIFICATION-SCHEDULE');assert.equal(r.latencyReviewStatus,'UNAVAILABLE-NO-SEPARATE-MEASUREMENT-RECEIPT-CONSUMER-TIMESTAMPS');assert.equal(r.counters.definitionsEquivalenceProven,false);
});
test('R35H aborted review does not emit a success report',async()=>{
 const j=await makeJournal(),c=new AbortController();c.abort();await assert.rejects(review(j,fitFixture(),{...opt,signal:c.signal}),/INTERRUPTED/);
});

test('R35H BLE notification origin is not sensor measurement time',async()=>{
 const r=await review(await makeJournal(),fitFixture(),opt);
 for(const f of ['heart','cadence']){assert.equal(r.fields[f].timestampBasis,'ORIGINAL-BLE-NOTIFICATION-OR-EVENT-NOT-PHYSICAL-MEASUREMENT');assert.equal(r.fields[f].physicalMeasurementTimestampVerified,false)}
 for(const f of ['speed','altitude'])assert.equal(r.fields[f].timestampBasis,'GPS-FIX-TIMESTAMP');
 assert.equal(r.endToEndLatencyVerified,false);
});

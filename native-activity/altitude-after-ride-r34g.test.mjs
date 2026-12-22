import test from 'node:test';import assert from 'node:assert/strict';
import {compareAfterRide} from './altitude-after-ride-r34g.mjs';
import {fitFixture,makeJournal,START} from './r32w/fixtures.mjs';
import {inspectEdgeFit} from '../coach-altitude-evidence/r34/fit-edge-input.mjs';
const opt={explicit:true,mode:'FREE-GPS'};
test('saved synthetic matched GPS and original FIT: paired height offset and slope error, no qualification',async()=>{
 const j=await makeJournal({grade:5}),raw=fitFixture({grade:3}),before=raw.slice(),r=await compareAfterRide(j,raw,opt);
 assert.equal(r.status,'DESCRIPTIVE-PAIRED-ALTITUDE');assert.ok(r.altitudePairs>=170);assert.ok(r.windows.length>=8);assert.ok(Math.abs(r.slopeDifferencePP.mean-2)<.3);assert.equal(r.fitBarometricProvenanceVerified,false);assert.equal(r.gradeQualified,false);assert.equal(r.cadenceTarget,null);assert.deepEqual(raw,before);
});
test('FREE-GPS only, STOP must be durable, different route/time or missing altitude gets no slope',async()=>{
 const j=await makeJournal();assert.equal((await compareAfterRide(j,fitFixture({start:START+86400000}),opt)).status,'MATCH-REVIEW');
 assert.equal((await compareAfterRide(j,fitFixture({offset:.1}),opt)).status,'MATCH-REVIEW');
 const no=await compareAfterRide(await makeJournal({missingAltitude:true}),fitFixture(),opt);assert.equal(no.status,'INSUFFICIENT-PAIRED-ALTITUDE');assert.equal(no.slopeDifferencePP.mean,null);
 await assert.rejects(compareAfterRide(await makeJournal({stop:false}),fitFixture(),opt),/STOP/);
 await assert.rejects(compareAfterRide(j,fitFixture(),{...opt,mode:'TRAINING-GENERATED'}),/FREE-GPS/);
});
test('exact original CRC adapter never declares a barometric source from FIT altitude fields',async()=>{
 const raw=fitFixture(),r=await inspectEdgeFit(raw,{explicit:true});assert.equal(r.ride.altitudeSource,'FIT-ALTITUDE-UNKNOWN');assert.equal(r.provenanceVerified,false);
 raw[20]^=1;await assert.rejects(inspectEdgeFit(raw,{explicit:true}),/CRC/);
});

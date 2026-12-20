import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeAltitudeField,auditRoad,aggregateCoverage} from './coverage-audit-v2.mjs';
function fixture({events=true,offset=0,mod}={}){
 const m=[{global:18,fields:{2:1000,7:200000,8:200000-offset,9:100000}},...(events?[{global:21,fields:{0:0,1:0,253:1000}},{global:21,fields:{0:0,1:4,253:1200}}]:[]),...Array.from({length:201},(_,i)=>({global:20,fields:{253:1000+i,5:i*500,2:2500+i}}))];
 return mod?(mod(m),m):m;
}
test('Garmin FIT altitude conversion is exact for both fields and distinguishes invalid sentinels',()=>{
 assert.equal(decodeAltitudeField(0,2),-500);assert.equal(decodeAltitudeField(2500,2),0);assert.equal(decodeAltitudeField(37304,78),6960.8);
 assert.equal(decodeAltitudeField(65535,2),null);assert.equal(decodeAltitudeField(4294967295,78),null);assert.equal(decodeAltitudeField(null,78),null);assert.equal(decodeAltitudeField(-1,2),null);assert.throws(()=>decodeAltitudeField(2500,3));
});
test('complete altitude and geometry can be chronometrically strict without qualifying the road grade',()=>{
 const r=auditRoad(fixture());assert.equal(r.validAltitudeRecords,201);assert.equal(r.standardOnly,201);assert.equal(r.legacyDisagreements,0);assert.equal(r.reason,'STRICT-COUVERTURE-OK');assert.equal(r.strictEligible,true);assert.equal(r.roadGradeQualified,false);assert.equal(r.activationAuthorized,false);
});
test('fractional timer fails strict gate despite descriptive geometry',()=>{
 const r=auditRoad(fixture({offset:500}));assert.equal(r.recordCoverage,1);assert.equal(r.mode,'provisional-interior');assert.ok(r.geometryCoverage>=.8);assert.equal(r.reason,'CHRONOMETRAGE-NON-STRICT');assert.equal(r.strictEligible,false);
});
test('no events leaves geometry indeterminate, not altitude absent',()=>{
 const r=auditRoad(fixture({events:false}));assert.equal(r.recordCoverage,1);assert.equal(r.geometryCoverage,null);assert.equal(r.reason,'CHRONOMETRAGE-NON-STRICT');assert.equal(r.strictEligible,false);
});
test('altitude standard/enhanced only, conflict, unavailable and fallback possibility are separately counted',()=>{
 const r=auditRoad(fixture({mod:m=>{const x=m.filter(r=>r.global===20);x[0].fields={...x[0].fields,2:null,78:2500};x[1].fields={...x[1].fields,78:2600};x[2].fields={...x[2].fields,2:null};x[3].fields={...x[3].fields,78:50000};}}));
 assert.equal(r.enhancedOnly,1);assert.equal(r.bothValid,1);assert.equal(r.conflict,1);assert.equal(r.neither,1);assert.equal(r.standardFallbackPossible,1);assert.equal(r.legacyDisagreements,0);assert.equal(r.validAltitudeRecords,199);
});
test('aggregation uses record-weighted coverage and counts distinct qualification reasons',()=>{
 const a=auditRoad(fixture()),b=auditRoad(fixture({events:false,mod:m=>{m.filter(x=>x.global===20)[0].fields[2]=null;}})),r=aggregateCoverage([a,b]);
 assert.equal(r.files,2);assert.equal(r.records,402);assert.equal(r.validAltitudeRecords,401);assert.equal(r.recordCoverage,401/402);assert.equal(r.completeRecords,1);assert.equal(r.descriptive80,1);assert.equal(r.strictEligible,1);assert.equal(r.geometryIndeterminate,1);assert.equal(aggregateCoverage([]).recordCoverage,null);
});

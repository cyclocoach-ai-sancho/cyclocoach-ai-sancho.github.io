import test from 'node:test';
import assert from 'node:assert/strict';
import {assessGradeTransitionFixture as assess} from './grade-transition-study.mjs';
const ref=g=>g===null?null:{grade:g,lower:g,upper:g};
function grid(rows){return rows.map(([r,g,age=100],i)=>{const endAt=(i+1)*2000;return {startM:i*20,endM:(i+1)*20,startAt:i*2000,endAt,reference:ref(r),observed:g===null?null:{grade:g,measurementAt:endAt-age,receivedAt:endAt,clockUncertaintyMs:0}}})}
const run=(rows,opts={})=>assess({fixtureOnly:true,referenceSource:'INDEPENDENT-ROAD-REFERENCE-FIXTURE',cells:grid(rows),...opts});
test('R35F immediate class response still requires two 20m checks for 40m pilot',()=>{
 const r=run([[0,0],[3,3],[3,3],[3,3]]);
 assert.equal(r.transitionCount,1);assert.equal(r.confirmedCount,1);assert.equal(r.confirmedOnlyMedianM,40);assert.equal(r.ageMaxMs,100);assert.equal(r.correctClassCoverageWhole,1);
});
test('R35F low transport age does not remove grade recognition lag',()=>{
 const r=run([[0,0],[3,0],[3,0],[3,0],[3,3],[3,3],[3,3]]);
 assert.equal(r.ageMaxMs,100);assert.equal(r.confirmedOnlyMedianM,100);assert.equal(r.confirmedOnlyMedianMs,10000);assert.equal(r.wrongM,60);
});
test('R35F short ramp entirely missed remains censored, not a zero-delay success',()=>{
 const r=run([[0,0],[3,0],[3,0],[0,0],[0,0]]);
 assert.equal(r.transitionCount,2);assert.equal(r.censoredCount,1);assert.equal(r.shortCensoredCount,1);assert.equal(r.confirmedOnlyMedianM,40);
});
test('R35F correct but too short for confirmation remains censored',()=>{
 const r=run([[0,0],[3,3],[0,0],[0,0]]);
 assert.equal(r.shortCensoredCount,1);assert.equal(r.correctClassCoverageWhole,1);
});
test('R35F loss and wrong class break a confirmation streak',()=>{
 const r=run([[0,0],[3,3],[3,null],[3,3],[3,0],[3,3],[3,3]]);
 assert.equal(r.absentM,20);assert.equal(r.wrongM,20);assert.equal(r.confirmedOnlyMedianM,120);
});
test('R35F 2 seconds including uncertainty is stale',()=>{
 const cells=grid([[0,0],[3,3,1999],[3,3,1999]]);cells[2].observed.clockUncertaintyMs=1;
 const r=run([],{cells});assert.equal(r.staleM,20);assert.equal(r.censoredCount,1);
});
test('R35F invalid clock or invalid grade not counted fresh',()=>{
 const cells=grid([[0,0],[3,3],[3,31]]);cells[1].observed.receivedAt=cells[1].endAt+1;
 const r=run([],{cells});assert.equal(r.invalidM,40);assert.equal(r.freshM,20);
});
test('R35F unknown reference keeps whole-route denominator and breaks transition',()=>{
 const r=run([[0,0],[null,3],[3,3],[3,3]]);
 assert.equal(r.unknownReferenceM,20);assert.equal(r.unknownReferenceFreshM,20);assert.equal(r.referenceCoverage,.75);assert.equal(r.correctClassCoverageWhole,.75);assert.equal(r.correctClassCoverageEligible,1);assert.equal(r.transitionCount,0);
});
test('R35F reference interval across slope class boundary is unknown',()=>{
 const cells=grid([[0,0],[3,3]]);cells[1].reference={grade:3,lower:2.4,upper:3.1};const r=run([],{cells});
 assert.equal(r.eligibleM,20);assert.equal(r.unknownReferenceM,20);
});
test('R35F preserve signed neutral types and false flat remains incorrect',()=>{
 const r=run([[.9,0],[-.9,.9],[-1,-1],[1,.99],[2.5,2.49]]);
 assert.equal(r.correctM,20);assert.equal(r.wrongM,80);
});
test('R35F neutral reference interval crossing exact zero is unknown',()=>{
 const cells=grid([[0,0]]);cells[0].reference={grade:0,lower:-.01,upper:.01};const r=run([],{cells});
 assert.equal(r.referenceCoverage,0);assert.equal(r.conditionalClassAccuracy,null);assert.equal(r.correctClassCoverageWhole,0);
});
test('R35F reject gaps and overlaps instead of silently removing them',()=>{
 for(const delta of [-1,1]){const cells=grid([[0,0],[3,3]]);cells[1].startM+=delta;assert.throws(()=>run([],{cells}))}
});
test('R35F unknown reference source and nonfixture rejected',()=>{
 assert.throws(()=>run([[0,0]],{referenceSource:'FIT-SAME-RIDE'}));assert.throws(()=>run([[0,0]],{fixtureOnly:false}));
});
test('R35F even perfect replay leaves all activation guards false',()=>{
 const r=run([[0,0],[3,3],[3,3]]);for(const k of ['physicalQualified','gradeQualified','activationAuthorized','coachPrescriptionActive','voiceAllowed','navigationAuthorized','referenceAccuracyCertified'])assert.equal(r[k],false);assert.equal(r.cadenceTarget,null);
});
test('R35F grid cells cannot exceed the 20m pilot spacing',()=>{
 const cells=grid([[0,0]]);cells[0].endM=40;assert.throws(()=>run([],{cells}));
});
test('R35F repeated measurement cannot confirm a transition twice',()=>{
 const cells=grid([[0,0],[3,3],[3,3]]);
 cells[1].endAt=3000;cells[2].startAt=3000;cells[2].endAt=3500;
 cells[1].observed.measurementAt=2900;cells[1].observed.receivedAt=3000;cells[2].observed={...cells[1].observed};
 const r=run([],{cells});assert.equal(r.freshM,60);assert.equal(r.censoredCount,1);
});
test('R35F same timestamp with conflicting grade is invalid',()=>{
 const cells=grid([[0,0],[3,3],[3,3]]);cells[1].endAt=3000;cells[2].startAt=3000;cells[2].endAt=3500;
 cells[1].observed.measurementAt=2900;cells[1].observed.receivedAt=3000;cells[2].observed={...cells[1].observed,grade:4};
 assert.equal(run([],{cells}).invalidM,20);
});
test('R35F grade observed before physical transition cannot confirm after it',()=>{
 const cells=grid([[0,0],[3,3],[3,3]]);
 cells[1].endAt=2500;cells[2].startAt=2500;cells[2].endAt=3500;
 cells[0].observed.measurementAt=1500;cells[1].observed.measurementAt=1900;cells[1].observed.receivedAt=2500;
 cells[2].observed.measurementAt=3400;cells[2].observed.receivedAt=3500;
 const r=run([],{cells});assert.equal(r.censoredCount,1);
});

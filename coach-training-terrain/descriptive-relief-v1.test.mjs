import test from 'node:test';import assert from 'node:assert/strict';
import {describeRelief,referenceProfiles,compareDescriptive} from './descriptive-relief-v1.mjs';
function fixture({events=true,offset=0,grade=4,missing=false}={}){
 return [{global:18,fields:{2:1000,7:200000,8:200000-offset,9:100000}},...(events?[{global:21,fields:{0:0,1:0,253:1000}},{global:21,fields:{0:0,1:4,253:1200}}]:[]),...Array.from({length:201},(_,i)=>({global:20,fields:{253:1000+i,5:i*500,2:missing?null:2500+i*grade/4}}))];
}
const labels=['Descente','0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +','Inconnue'];
function evidence(climb,unknown,mode='conditional-candidate'){const bands=labels.map((label,i)=>({label,fraction:i===3?climb:i===1?1-climb-unknown:i===8?unknown:0}));return {mode,eligible:unknown<=.2,profile:{coverage:1-unknown,bands},roadGradeQualified:false,activationAuthorized:false};}
function item(id,day,e,start=1000){return {id,day:'2026-01-'+day,start,evidence:e}}
const checkFlags=r=>{for(const k of ['trainingPrescribed','activationAuthorized','navigationAuthorized','roadGradeQualified','speedOrVamAuthorized','cadenceTargetAuthorized'])assert.equal(r[k],false)};
test('exact and fractional timing preserve same geometric class without unlocking temporal metrics',()=>{
 const a=describeRelief(fixture(),'road'),b=describeRelief(fixture({offset:500}),'road');assert.equal(a.mode,'strict');assert.equal(b.mode,'provisional-interior');assert.equal(b.eligible,true);assert.ok(b.profile.coverage>=.8);assert.ok(b.profile.ranges.climb.min>=.8);assert.equal(b.confidence,'CONDITIONAL-TIMING-DESCRIPTIVE');checkFlags(a);checkFlags(b);
});
test('unknown or non-road records do not become flat or eligible',()=>{for(const [f,k] of [[fixture({events:false}),'road'],[fixture({missing:true}),'road'],[fixture(),'indoor']]){const r=describeRelief(f,k);assert.equal(r.eligible,false);checkFlags(r)}});
test('duplicate activity rejected and same-day evidence uses one reference, prioritizing strict timing',()=>{
 const a=item('a','01',evidence(.2,.1,'strict')),b=item('b','01',evidence(.1,0)),c=item('c','02',evidence(.3,0)),d=item('d','03',evidence(.6,0));
 const out=referenceProfiles([a,b,c,d]);assert.equal(out.eligibleRides,4);assert.equal(out.distinctDays,3);assert.equal(out.selectedModeCounts.strict,1);assert.equal(out.references.lowerRelief.id,'a');assert.equal(out.contrastConservative,true);assert.throws(()=>referenceProfiles([a,a]));checkFlags(out);
});
test('unknown distance prevents unsupported contrast; no references with insufficient days',()=>{
 const a=item('a','01',evidence(.2,.15)),b=item('b','02',evidence(.21,.15)),c=item('c','03',evidence(.22,.15));const r=referenceProfiles([a,b,c]);assert.equal(r.ready,true);assert.equal(r.contrastConservative,false);assert.ok(r.contrastLowerBound<0);assert.equal(referenceProfiles([a,b]).references,null);checkFlags(r);
});
test('comparisons support different routes without identity and propagate unknown fractions',()=>{
 const a=evidence(.3,.1).profile,b=evidence(.2,.2).profile,r=compareDescriptive(a,b);assert.equal(r.status,'DESCRIPTIVE-COMPARISON');assert.ok(Math.abs(r.ranges.climb.min-(-.1))<1e-10);assert.ok(Math.abs(r.ranges.climb.max-.2)<1e-10);assert.equal(compareDescriptive(null,b).status,'UNDETERMINED');checkFlags(r);
});
test('invalid band partition fails closed',()=>{const p=evidence(.3,.1).profile;p.bands[0].fraction=.1;assert.throws(()=>compareDescriptive(p,p))});

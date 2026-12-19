import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {analyzeClimbs} from '../climb-catalog/segments-v2.mjs';
import {rideProfile,overview,gradeBand} from './view.mjs';
const a={kind:'road',primary:{id:'b'.repeat(64)},reviewKey:JSON.stringify([0,300000,300000,150000,2,2,'road'])};
function profile(o){const raw=new Uint8Array(qualifiedFixture(o)),expected=analyzeClimbs(raw,'road',a.primary.id).passages;return {raw,expected,v:rideProfile(raw,a,expected)}}
test('profile shows original FIT altitude endpoints and identical catalogue/pacing boundaries',()=>{
 const {v,expected}=profile({elapsed:300,grade:5});
 assert.ok(v.segments.length>0&&v.passages.length===1);assert.equal(v.segments[0].altFrom,100);assert.ok(v.segments.every(s=>Math.abs((s.altTo-s.altFrom)/(s.to-s.from)*100-s.grade)<1e-6));assert.equal(v.passages[0].from,expected[0].from);assert.equal(v.passages[0].to,expected[0].to);assert.equal(v.roadGradeVerified,false);assert.equal(v.activationAuthorized,false);assert.equal(v.axisValid,true);
});
test('gaps and separate timer windows remain distinct; no bridge between segments',()=>{
 const {v}=profile({elapsed:300,timer:240,windows:[[0,120],[180,300]]});
 const splits=v.segments.filter(s=>s.breakBefore);assert.ok(splits.length>=2);assert.ok(splits[1].from>v.segments[v.segments.indexOf(splits[1])-1].to);
});
test('missing altitude yields explicit lacuna, no invented elevations; catalogue mismatch rejected',()=>{
 const {v,raw,expected}=profile({elapsed:300,edit:r=>({...r,alt:r.i>90&&r.i<160?null:r.alt})});
 assert.ok(v.segments.filter(s=>s.breakBefore).length>=2);assert.ok(expected.length>0);assert.throws(()=>rideProfile(raw,a,[]),/PASSAGES/);
});
test('empty route catalogue and reconciliation refusal',()=>{
 const c={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,evidence:[],groups:[],roadCount:1,passages:2,unlocated:2,ambiguous:0,repeated:0,withGeometry:1,withPassages:1};
 const v=overview(c,{rest:55,threshold:158,max:172});assert.equal(v.groups,0);assert.equal(v.classified,0);assert.equal(v.passages,2);assert.throws(()=>overview({...c,unlocated:1},{rest:55,threshold:158,max:172}),/CONCORDANCE/);
 assert.deepEqual([-3,0,2,5,8].map(gradeBand),['descente','faible','2–5 %','5–8 %','8 % et +']);
});
test('positive repeated geographic group uses latest passage and strict earlier dates',async()=>{
 const {geometryBlocks,candidatesFromBlocks}=await import('../climb-catalog/segments-v2.mjs');
 const {groupPassages}=await import('../climb-catalog/catalog-evidence-r24d.mjs');
 const passes=[];
 for(let j=0;j<3;j++){const t=1165399200+j*86400,r=Array.from({length:81},(_,i)=>({time:t+i,distance:5*i,alt:100+.25*i,hr:130+j,cadence:90,lat:48+i*5/111195,lon:2}));passes.push(...candidatesFromBlocks(geometryBlocks(r,[[t,t+80]]),a.primary.id,'strict'))}
 const {groups}=groupPassages(passes),catalog={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,evidence:groups,groups:groups.map(()=>({})),roadCount:3,passages:3,unlocated:0,ambiguous:0,repeated:1,withGeometry:3,withPassages:3};
 const v=overview(catalog,{rest:55,threshold:158,max:172});assert.equal(v.comparable,1);assert.equal(v.eligibleDemand,1);assert.equal(v.classified,0);
});

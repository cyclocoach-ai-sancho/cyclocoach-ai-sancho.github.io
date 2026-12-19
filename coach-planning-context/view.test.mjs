import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPlanning} from './view.mjs';
import {baseline,project,applyWeek} from '../coach-availability/state.mjs';
const now=Date.parse('2026-12-19T10:00:00Z'),date='2026-12-19';
function inputs(caution='CONTEXTE-INSUFFISANT',all=false){
 const seed=baseline({schema:'R22G-private-context-v1',availability:{value:null}},'a'.repeat(64));
 const days=project(seed,seed,null,now).days;
 const state=all?applyWeek(applyWeek(seed,seed,{explicit:true,expectedRevision:0,week:0,asOf:date,selected:days.filter(d=>d.editable&&d.week===0).map(d=>d.date)},now),seed,{explicit:true,expectedRevision:1,week:1,asOf:date,selected:days.filter(d=>d.week===1).map(d=>d.date)},now):seed;
 const flags={activationAuthorized:false,recoveryEstimated:false,fitnessEstimated:false,fatigueEstimated:false},direction={direction:'unknown'},p=n=>({days:n,confirmedDays:0,recordedDays:0,meanLower:null,meanUpper:null,strictMeanLower:null,strictMeanUpper:null});
 const load={...flags,schema:'R25A-load-v1',asOf:date,zone:'Europe/Paris',archiveCompletenessKnown:false,confirmedDays:0,staleDays:0,strictComparison35:direction,conditionalComparison35:direction,periods:{recent:p(7),long:p(42)},rows:Array.from({length:43},(_,i)=>({date:i===42?date:'',recordedSessions:0}))};
 const context={...flags,schema:'R25B-context-v1',date,automaticPrescription:false,coros:{usedForDecision:false},caution,confirmedDays:0,strictDirection:'unknown',conditionalDirection:'unknown',todayRecorded:0,observation:null};
 const input={schema:'R25C-input-v1',asOf:date,activationAuthorized:false,confirmed:0,stale:0,revision:0,today:null};
 return [project(state,seed,{'2026-12-19':90},now),load,context,input,now];
}
test('unknown availability stays unknown and old durations do not count',()=>{const v=projectPlanning(...inputs());assert.equal(v.days.find(d=>d.today).status,'A-DECLARER');assert.ok(v.days.every(d=>d.minutes===null&&d.session===null&&!d.restInferred));assert.equal(v.externalUsedForDecision,false)});
test('all declared available days retained; no fixed frequency or spacing, future is not cleared',()=>{const v=projectPlanning(...inputs('AUCUNE-ALERTE-DECLAREE',true));assert.equal(v.days.filter(d=>d.editable&&d.availability==='available').length,9);assert.equal(v.days.find(d=>d.today).status,'AUCUNE-ALERTE-DECLAREE');assert.ok(v.days.filter(d=>d.editable&&!d.today).every(d=>d.status==='REVOIR-LE-JOUR-MEME'));assert.equal(v.automaticPrescription,false)});
test('adverse same-day context always preserved, never projected as future fitness',()=>{for(const caution of ['SUSPENDRE','REPORTER-REEXAMINER','REEXAMINER','CONTEXTE-INSUFFISANT']){const v=projectPlanning(...inputs(caution,true));assert.equal(v.cautionToday,caution);assert.equal(v.days.find(d=>d.today).status,caution);assert.ok(v.days.filter(d=>d.editable&&!d.today).every(d=>d.status==='REVOIR-LE-JOUR-MEME'))}});
test('reject divergent journal, availability dates, coverage, activity or direction',()=>{for(const mutate of [a=>a[3].confirmed=1,a=>a[0].days[0].date=date,a=>a[1].periods.recent.meanLower=0,a=>a[2].todayRecorded=1,a=>a[2].strictDirection='lower',a=>a[2].automaticPrescription=true]){const a=inputs();mutate(a);assert.throws(()=>projectPlanning(...a))}});
test('declared unavailability is not confirmed rest and warning remains visible',()=>{const a=inputs('SUSPENDRE',true);a[0].days.find(d=>d.today).status='unavailable';const v=projectPlanning(...a);assert.equal(v.days.find(d=>d.today).status,'INDISPONIBLE');assert.equal(v.cautionToday,'SUSPENDRE');assert.equal(v.days.find(d=>d.today).restInferred,false)});

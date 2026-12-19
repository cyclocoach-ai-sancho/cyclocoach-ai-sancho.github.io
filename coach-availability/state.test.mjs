import test from 'node:test';
import assert from 'node:assert/strict';
import {baseline,project,applyWeek,checkState} from './state.mjs';
import {emptyAvailability} from '../context-migration/legacy/banc-r11n-disponibilites/availability.mjs';
const date=Date.parse('2026-12-19T10:00:00Z'),context=v=>({schema:'R22G-private-context-v1',availability:{headPresent:v!==null,value:v}}),seed=v=>baseline(context(v),'a'.repeat(64)),cmd=(s,week,selected)=>({explicit:true,expectedRevision:s.revision,asOf:'2026-12-19',week,selected});
test('read-only view distinguishes undeclared, declared and legacy values; no duration or prescription',()=>{
 const s=seed({schema:'R11N-availability-v1',revision:1,days:[{date:'2026-12-20',available:true},{date:'2026-12-22',available:false}]}),v=project(s,s,{'2026-12-19':90,'2026-12-20':0},date);
 assert.equal(v.days.length,14);assert.equal(v.days.find(d=>d.date==='2026-12-19').status,'unknown');assert.equal(v.days.find(d=>d.date==='2026-12-19').legacy,'positive');assert.equal(v.days.find(d=>d.date==='2026-12-20').status,'available');assert.equal(v.days.find(d=>d.date==='2026-12-22').status,'unavailable');
 assert.ok(v.days.every(d=>d.minutes===null&&d.candidate===null));assert.equal(v.activePrescription,false);assert.equal(v.legacyUsedForDecision,false);
});
test('one-week explicit save preserves earlier dates and unknown next week',()=>{
 const s=seed({schema:'R11N-availability-v1',revision:1,days:[{date:'2026-12-18',available:true},{date:'2026-12-22',available:true}]}),updated=applyWeek(s,s,cmd(s,0,['2026-12-20']),date);
 assert.equal(updated.revision,1);const v=project(updated,s,null,date);
 assert.equal(v.days.find(d=>d.date==='2026-12-18').status,'available');assert.equal(v.days.find(d=>d.date==='2026-12-19').status,'unavailable');assert.equal(v.days.find(d=>d.date==='2026-12-20').status,'available');assert.equal(v.days.find(d=>d.date==='2026-12-22').status,'available');assert.equal(v.days.find(d=>d.date==='2026-12-23').status,'unknown');
 assert.equal(applyWeek(updated,s,cmd(updated,0,['2026-12-20']),date),updated);assert.equal(s.revision,0);
});
test('stale revision, past date, different week, unconfirmed command and date change refused',()=>{
 const s=seed(null),c=cmd(s,0,['2026-12-20']),u=applyWeek(s,s,c,date);
 assert.throws(()=>applyWeek(u,s,c,date),/COMMANDE/);
 assert.throws(()=>applyWeek(s,s,cmd(s,0,['2026-12-18']),date),/JOUR/);
 assert.throws(()=>applyWeek(s,s,cmd(s,0,['2026-12-22']),date),/JOUR/);
 assert.throws(()=>applyWeek(s,s,{...c,explicit:false},date),/COMMANDE/);
 assert.throws(()=>applyWeek(s,s,c,Date.parse('2026-12-19T23:30:00Z')),/COMMANDE/);
 assert.throws(()=>checkState(u,{...s,base:'b'.repeat(64)},date),/BASE/);
});
test('future week selected without altering current week, selection crosses New Year correctly',()=>{
 const now=Date.parse('2026-12-31T12:00:00Z'),s=seed(emptyAvailability());
 const u=applyWeek(s,s,{explicit:true,expectedRevision:0,asOf:'2026-12-31',week:1,selected:['2027-01-05','2027-01-07']},now),v=project(u,s,null,now);
 assert.equal(v.days.find(x=>x.date==='2027-01-05').status,'available');assert.ok(v.days.filter(x=>x.week===0).every(x=>x.status==='unknown'));
 assert.equal(v.days.find(x=>x.date==='2027-01-06').status,'unavailable');
});

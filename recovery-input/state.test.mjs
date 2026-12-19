import test from 'node:test';
import assert from 'node:assert/strict';
import {baseline,perform,projectInput,attestation,checkState} from './state.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),asOf=localDay(now),days=Object.fromEntries(Array.from({length:43},(_,i)=>[new Date(now-(42-i)*86400000).toISOString().slice(0,10),i===40?['activity-proof']:[]])),inventory={zone:'Europe/Paris',asOf,source:['a','b','c'].map(x=>x.repeat(64)),days};
const ctx={calendar:{value:null},wellbeing:{value:null}},seed=baseline(ctx,inventory,'d'.repeat(64)),feel={fatigue:'high',legs:'heavy',sleep:'poor',stress:'unknown',health:'usual'};
const doIt=(state,command,t=now)=>perform(state,seed,inventory,{expectedRevision:state.revision,explicit:true,...command},t);
test('read-only baseline does not attest days or fabricate observation',()=>{
 const v=projectInput(seed,seed,inventory,now);assert.equal(v.days.length,42);assert.equal(v.confirmed,0);assert.equal(v.today,null);assert.equal(v.pilotSaved,false);assert.equal(v.activationAuthorized,false);assert.ok(v.days.every(d=>d.status==='unknown'));
});
test('explicit calendar selection, reversal and no default today attestation',()=>{
 const before=JSON.stringify(seed),date='2026-12-17',a=doIt(seed,{type:'calendar',attestation,dates:[date]});
 assert.equal(a.revision,1);assert.equal(projectInput(a,seed,inventory,now).confirmed,1);assert.equal(a.ledger.records[0].tokens[0],'activity-proof');assert.equal(JSON.stringify(seed),before);
 assert.throws(()=>doIt(a,{type:'calendar',attestation,dates:[asOf]}));assert.throws(()=>doIt(a,{type:'calendar',attestation:'wrong',dates:[date]}));
 const b=doIt(a,{type:'calendar',attestation,dates:[]});assert.equal(b.revision,2);assert.equal(projectInput(b,seed,inventory,now).confirmed,0);
});
test('explicit journal save, revise, remove, no auto approval and no mutation of seed',()=>{
 const a=doIt(seed,{type:'journal',action:'save',feel}),b=doIt(a,{type:'journal',action:'save',feel:{...feel,fatigue:'low'}},now+1000);
 assert.equal(a.journal.records[0].feel.fatigue,'high');assert.equal(b.revision,2);assert.equal(b.journal.records.length,1);assert.equal(projectInput(b,seed,inventory,now+1000).today.feel.fatigue,'low');
 const c=doIt(b,{type:'journal',action:'remove'},now+2000);assert.equal(c.journal.records.length,0);assert.equal(c.revision,3);assert.equal(seed.journal.records.length,0);
});
test('wrong revision, no attestation, future/date rollover or all unknown refused',()=>{
 assert.throws(()=>doIt(seed,{type:'journal',action:'save',feel,explicit:false}));
 assert.throws(()=>doIt(seed,{type:'journal',action:'save',feel,expectedRevision:99}));
 assert.throws(()=>doIt(seed,{type:'journal',action:'save',feel},now+86400000));
 assert.throws(()=>doIt(seed,{type:'journal',action:'save',feel:Object.fromEntries(Object.keys(feel).map(k=>[k,'unknown']))}));
});
test('source mismatch and revision drift fail closed; stale attestation not counted',()=>{
 const a=doIt(seed,{type:'calendar',attestation,dates:['2026-12-17']});
 assert.throws(()=>checkState({...a,base:['f'.repeat(64),...a.base.slice(1)]},seed,now));
 assert.throws(()=>checkState({...a,revision:10},seed,now));
 const changed=structuredClone(inventory);changed.days['2026-12-17'].push('new-proof');assert.equal(projectInput(a,seed,changed,now).stale,1);
});

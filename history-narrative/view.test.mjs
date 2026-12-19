import test from 'node:test';
import assert from 'node:assert/strict';
import {project,periods,describe} from './view.mjs';
import {empty,change} from '../context-migration/legacy/banc-r10s-wellbeing-journal/journal.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),time=d=>Date.parse(d+'T12:00:00Z'),feels={fatigue:'moderate',legs:'unknown',sleep:'good',stress:'unknown',health:'unknown'};
const row=(date,kind='road')=>({date,startMs:time(date),kind,timerMs:60000,elapsedMs:60000,distanceCm:10000,ascentMeters:20,quality:{mode:'strict',seconds:{observed:60,heart:50,cadence:60,positiveCadence:30,power:0,positivePower:0,roadGeometry:0},thresholdSeconds:0,zoneSeconds:{belowRest:0,under50:50,'50to60':0,'60to70':0,'70to80':0,'80to90':0,'90to100':0,aboveMax:0},blockSeconds:0,climbSeconds:0,climbCount:0}});
const qualities=()=>({schema:'R26B-qualities-v1',activationAuthorized:false,objectiveInferred:false,reference:{threshold:150},calendar:{schema:'R26A-calendar-v1',activationAuthorized:false,archiveCompletenessKnown:false,asOf:'2026-12-19',first:'2025-12-01',last:'2026-12-02',rows:[row('2025-12-01'),row('2026-12-02'),row('2026-12-02','indoor')]}});
const state=journal=>({schema:'R25C-pilot-v1',revision:journal.revision,journal});
const declaration=(date,action='save',feel=feels,base=empty())=>change(base,{expectedRevision:base.revision,explicit:true,date,action,feel},time(date));
const current={unit:'month',kind:'road',key:'2026-12'};
test('period, comparison dates and contextual declarations are separate and attributable',()=>{
 const j=declaration('2026-12-02'),legacy={journal:[{date:'2026-12-02',fatigue:6,sleep:'normal',pain:false,note:'secret'}],goals:[{date:'2026-12-03',horizon:'court',kind:'cadence',note:'secret'}]};
 const v=project(qualities(),state(j),legacy,now),d=describe(v,current);
 assert.equal(d.period.count,1);assert.equal(d.qualities.groups[0].thresholdSeconds,0);
 assert.equal(d.comparison.status,'OBSERVE');assert.equal(d.comparison.days,18);assert.equal(d.comparison.reference.rows[0].date,'2025-12-01');
 assert.equal(d.journal.rows.length,1);assert.equal(d.journal.fields.legs.known,0);assert.equal(d.journal.fields.fatigue.counts.moderate,1);assert.equal(d.journal.elapsedDays,19);
 assert.equal(d.legacy.journal.length,1);assert.equal(d.legacy.goals[0].kind,'cadence');assert.equal(d.interpretation.objectiveAttainmentInferred,false);
 assert.equal(d.journal.activityAssociationInferred,false);assert.equal(d.interpretation.historicalDecisionReconstructed,false);assert.ok(!JSON.stringify(v).includes('secret'));
});
test('calendar seasons cross New Year and practice filter does not relabel journal',()=>{
 const v=project(qualities(),state(declaration('2026-12-02')),null,now);
 const p=periods(v,{unit:'season',kind:'all'}).find(x=>x.key==='2027-S0');
 assert.equal(p.start,'2026-12-01');assert.equal(p.end,'2027-03-01');assert.equal(p.count,2);
 const d=describe(v,{unit:'season',kind:'virtual',key:p.key});assert.equal(d.period.count,0);assert.equal(d.journal.rows.length,1);assert.equal(d.legacy.available,false);assert.equal(d.comparison.status,'INSUFFISANT');assert.equal(d.qualities.groups.length,0);
});
test('explicit correction recomputes from current revision without mutating old report or past decisions',()=>{
 const j=declaration('2026-12-02'),first=project(qualities(),state(j),null,now);
 const updated=declaration('2026-12-02','remove',undefined,j),second=project(qualities(),state(updated),null,now);
 assert.equal(describe(first,current).journal.rows.length,1);assert.equal(describe(second,current).journal.rows.length,0);assert.equal(describe(second,current).journal.revision,2);assert.equal(second.historicalDecisionReconstructed,false);
});
test('future journal refused, future legacy rows withheld, invalid legacy rejected',()=>{
 const j=declaration('2026-12-20');
 assert.throws(()=>project(qualities(),state(j),null,now),/HORLOGE/);
 const legacy={journal:[{date:'2026-12-20',fatigue:1,sleep:'good',pain:false,note:''}],goals:[{date:'2026-12-20',horizon:'long',kind:'endurance',note:''}]},v=project(qualities(),state(empty()),legacy,now);
 assert.equal(v.legacy.futureJournal,1);assert.equal(v.legacy.futureGoals,1);assert.equal(describe(v,current).legacy.goals.length,0);
 assert.throws(()=>project(qualities(),state(empty()),{...legacy,journal:[{date:'bad'}]},now),/LEGACY/);
});

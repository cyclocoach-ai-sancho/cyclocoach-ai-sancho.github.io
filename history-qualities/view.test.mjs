import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r25a.mjs';
import {capture,project,select,summarize} from './view.mjs';
const now=Date.parse('2026-12-19T12:00:00Z');
async function input(){const {seed,collection}=await readBackup(await fixture()),rows=new Map(),periodRows=new Map();let profile;
 const analytics=await inspectCollection(seed,collection.files,{onProfile:p=>{profile=p},onPrimary:r=>capture(rows,periodRows,r,profile)});
 return {s:{catalog:collection.catalog,analytics,activities:rows.size,activationAuthorized:false},rows,periodRows,profile};
}
const view=i=>project(i.s,i.rows,i.periodRows,i.profile,now);
test('primary archive exact coverage and period partition with no inferred progress',async()=>{const i=await input(),v=view(i);
 assert.equal(v.calendar.rows.length,i.s.activities);assert.equal(v.objectiveInferred,false);assert.equal(v.fitnessChangeInferred,false);
 for(const unit of ['month','season','year']){const periods=select(v,{unit,kind:'all'});assert.equal(periods.reduce((s,p)=>s+summarize(p).count,0),i.s.activities);assert.equal(periods.reduce((s,p)=>s+summarize(p).timerMs,0),v.calendar.rows.reduce((s,r)=>s+r.timerMs,0))}
 assert.ok(!JSON.stringify(v).includes(i.s.catalog.source[0]));
});
test('retrospective heart threshold and CAD zero vs missing, types and modes separated',()=>{
 const make=(mode,kind,heart,cadence,positiveCadence)=>({kind,timerMs:60000,quality:{mode,seconds:{heart,cadence,positiveCadence,observed:60,power:0,positivePower:0,roadGeometry:0},thresholdSeconds:0,zoneSeconds:{belowRest:0,under50:heart,'50to60':0,'60to70':0,'70to80':0,'80to90':0,'90to100':0,aboveMax:0},climbSeconds:0,climbCount:0,blockSeconds:0}});
 const rows=[make('strict','road',50,60,0),make('conditional-candidate','road',0,0,0),make('strict','indoor',50,60,60)],v=summarize({count:3,timerMs:180000,rows});
 assert.equal(v.groups.length,3);assert.equal(v.groups[0].thresholdSeconds,0);assert.equal(v.groups[0].positiveCadenceSeconds,0);assert.equal(v.groups[0].climbCount,null);assert.equal(v.groups[1].thresholdSeconds,null);assert.equal(v.groups[1].positiveCadenceSeconds,null);assert.equal(v.groups[2].positiveCadenceSeconds,60);assert.equal(v.skillAcquiredInferred,false);
});
test('calendar empty and descriptive duration threshold not treated as accomplished objective',()=>{assert.equal(summarize({count:0,timerMs:0,rows:[]}).groups.length,0);const r={kind:'road',timerMs:5400000,quality:{mode:'declared-only',seconds:{heart:0,cadence:0,positiveCadence:0,observed:0,power:0,positivePower:0,roadGeometry:0},thresholdSeconds:0,zoneSeconds:{belowRest:0,under50:0,'50to60':0,'60to70':0,'70to80':0,'80to90':0,'90to100':0,aboveMax:0},blockSeconds:0,climbSeconds:0,climbCount:0}};const v=summarize({count:1,timerMs:r.timerMs,rows:[r]});assert.equal(v.longCount,1);assert.equal(v.objectiveInferred,false);assert.equal(v.groups[0].thresholdSeconds,null)});
test('reject divergent coverage or retrospective exposure before display',async()=>{const i=await input();const first=[...i.rows.values()][0];i.s.analytics.timing[first.kind][first.mode].seconds.heart++;assert.throws(()=>view(i),/COUVERTURE/);i.s.analytics.timing[first.kind][first.mode].seconds.heart--;i.s.analytics.loadHistory.totals[first.kind][first.mode].atOrAboveThresholdSeconds++;assert.throws(()=>view(i),/EXPOSITION/)});

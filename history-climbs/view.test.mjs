import test from 'node:test';
import assert from 'node:assert/strict';
import {groupPassages} from '../climb-catalog/catalog-evidence-r24d.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {capture,project,reconcile,describe,periods} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r25a.mjs';
const epoch=631065600000,now=Date.parse('2027-01-03T12:00:00Z'),time=s=>(Date.parse(s)-epoch)/1000;
const id=i=>i.toString(16).padStart(64,'0');
function pass(i,date,{seconds=80,shift=0,mode='strict',located=true,heartSeconds=seconds,cadenceSeconds=seconds}={}){
 const start=time(date),lon=2+shift/(111195*Math.cos(48*Math.PI/180)),vam=20/seconds*3600;
 return {passageKey:id(i)+':'+start+':'+(start+seconds)+':R24B-pilot-v2',start,end:start+seconds,mode,seconds,meters:400,netRise:20,grade:5,vam,
 heart:heartSeconds?130:null,heartSeconds,cadence:cadenceSeconds?90:null,cadenceSeconds,ratio:heartSeconds===seconds?vam/130:null,gpsQualified:located,
 trace:located?[{distance:0,gps:[48,lon]},{distance:400,gps:[48+400/111195,lon]}]:null};
}
function input(passages){
 const sorted=passages.slice().sort((a,b)=>a.start-b.start),rows=new Map(),baseRows=[];
 for(const p of sorted){
  const start=p.start-30,startMs=epoch+start*1000;rows.set(p.passageKey.split(':')[0],{source:'coros',kind:'road',start,timerMs:120000,geometrySeconds:p.seconds,passages:[p]});
  baseRows.push({kind:'road',startMs,timerMs:120000,elapsedMs:180000,distanceCm:80000,ascentMeters:20,date:localDay(startMs)});
 }
 const {groups,unlocated,ambiguous}=groupPassages(sorted);
 const catalog={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,roadGradeVerified:false,roadCount:sorted.length,withGeometry:sorted.length,withPassages:sorted.length,passages:sorted.length,unlocated:unlocated.length,ambiguous:ambiguous.length,groups:groups.map(g=>({passageCount:g.passages.length})),evidence:groups};
 const base={schema:'R26A-calendar-v1',activationAuthorized:false,archiveCompletenessKnown:false,asOf:localDay(now),first:baseRows[0].date,last:baseRows.at(-1).date,rows:baseRows};
 return {base,catalog,rows};
}
const v=x=>reconcile(x.base,x.catalog,x.rows,now);
test('latest period passage and latest admissible prior, not best nor future',()=>{
 const a=pass(1,'2026-11-30T12:00:00Z',{seconds:70}),b=pass(2,'2026-12-02T12:00:00Z',{seconds:90}),c=pass(3,'2026-12-04T12:00:00Z',{seconds:80}),d=pass(4,'2027-01-01T12:00:00Z',{seconds:65});
 const r=describe(v(input([a,b,c,d])),'month','2026-12');
 assert.equal(r.total.candidates,2);assert.equal(r.groups[0].current.startMs,epoch+c.start*1000);assert.equal(r.groups[0].prior.startMs,epoch+b.start*1000);
 assert.equal(r.groups[0].prior.deltas.seconds,-10);assert.equal(r.groups[0].eligibleEarlier,2);assert.equal(r.groups[0].excluded.POSTERIEUR,1);assert.equal(r.comparableGroups,1);
 assert.equal(r.recordAuthorized,false);assert.equal(r.fitnessChangeInferred,false);assert.ok(!JSON.stringify(r).includes('samples'));assert.ok(!JSON.stringify(r).includes(id(1)));
});
test('unlocated and ambiguous passes remain individual and are never compared',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z'),b=pass(2,'2026-12-02T12:00:00Z',{shift:12}),c=pass(3,'2026-12-03T12:00:00Z',{shift:24}),d=pass(4,'2026-12-04T12:00:00Z',{located:false});
 const r=describe(v(input([a,b,c,d])),'month','2026-12');
 assert.equal(r.total.candidates,4);assert.equal(r.total.grouped,2);assert.equal(r.total.unlocated,1);assert.equal(r.total.ambiguous,1);assert.equal(r.groups.length,1);assert.equal(r.passages.length,4);assert.equal(r.groups[0].prior,null);assert.equal(r.groups[0].excluded.LIMITES??r.groups[0].excluded.TRACE,1);
});
test('same local day rejected despite distinct UTC dates; incomplete sensor deltas unavailable',()=>{
 const a=pass(1,'2026-11-30T12:00:00Z'),b=pass(2,'2026-12-01T23:20:00Z'),c=pass(3,'2026-12-02T02:00:00Z',{heartSeconds:20,cadenceSeconds:0});
 const r=describe(v(input([a,b,c])),'month','2026-12');
 assert.equal(r.groups[0].excluded['MEME-JOUR-PARIS'],1);assert.equal(r.groups[0].prior.startMs,epoch+a.start*1000);assert.equal(r.groups[0].prior.deltas.heart,null);assert.equal(r.groups[0].prior.deltas.cadence,null);
});
test('passage crossing Paris midnight assigned to activity-start period without duplication',()=>{
 const a=pass(1,'2026-12-31T23:00:15Z');const data=v(input([a]));
 assert.equal(describe(data,'month','2026-12').total.candidates,1);assert.equal(describe(data,'month','2027-01').total.candidates,0);
 assert.equal(periods(data,'season')[0].key,'2027-S0');assert.equal(describe(data,'season','2027-S0').total.candidates,1);
});
test('mismatched passage or inventory fails closed',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z'),b=pass(2,'2026-12-02T12:00:00Z'),x=input([a,b]);
 x.catalog.evidence[0].passages[0].meters++;assert.throws(()=>v(x),/RAPPROCHEMENT/);
 const y=input([a,b]);y.rows.delete(id(2));assert.throws(()=>v(y),/SOURCE/);
});
test('primary FIT fixture rebuilt with existing catalogue, missing GPS not fabricated',async()=>{
 const {seed,collection}=await readBackup(await fixture()),rows=new Map(),periodRows=new Map();
 await inspectCollection(seed,collection.files,{onPrimary:r=>capture(rows,periodRows,r)});
 const view=project({catalog:collection.catalog,activities:rows.size,added:1,activationAuthorized:false},rows,periodRows,now);
 const p=periods(view,'year').find(p=>p.count===2),r=describe(view,'year',p.key);
 assert.equal(r.total.candidates,2);assert.equal(r.total.unlocated,2);assert.equal(r.groups.length,0);assert.equal(r.comparableGroups,0);assert.equal(r.total.road,2);
});

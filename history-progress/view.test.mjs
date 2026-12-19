import test from 'node:test';
import assert from 'node:assert/strict';
import {groupPassages} from '../climb-catalog/catalog-evidence-r24d.mjs';
import {reconcile} from '../history-climbs/view.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {attach,describe,inventory,capture,project} from '../progressive-comparisons/view.mjs';
import {slopeBand} from '../progressive-comparisons/slopes.mjs';
import {analyzeSlopes,labels} from '../history-slopes/slopes.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {selectGate,qualify} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r25a.mjs';
const epoch=631065600000,now=Date.parse('2026-12-19T23:00:00Z'),time=s=>(Date.parse(s)-epoch)/1000,id=i=>i.toString(16).padStart(64,'0');
function pass(i,date,{seconds=80,meters=400,grade=5,shift=0,mode='strict',located=false,heartSeconds=seconds,cadenceSeconds=seconds,heart=130,cadence=90,altitude=100}={}){
 const start=time(date),lon=2+shift/(111195*Math.cos(48*Math.PI/180)),rise=meters*grade/100,vam=rise/seconds*3600;
 return {passageKey:id(i)+':'+start+':'+(start+seconds)+':R24B-pilot-v2',start,end:start+seconds,mode,seconds,meters,netRise:rise,grade,vam,altitude,heart:heartSeconds?heart:null,heartSeconds,cadence:cadenceSeconds?cadence:null,cadenceSeconds,ratio:heartSeconds===seconds?vam/heart:null,gpsQualified:located,trace:located?[{distance:0,gps:[48,lon]},{distance:meters,gps:[48+meters/111195,lon]}]:null};
}
function input(passages,empty=[]){
 const sorted=passages.slice().sort((a,b)=>a.start-b.start),rows=new Map(),baseRows=[];
 for(const p of sorted){
  const start=p.start-30,startMs=epoch+start*1000;rows.set(p.passageKey.split(':')[0],{source:'coros',kind:'road',start,timerMs:180000,geometrySeconds:p.seconds,passages:[p],slopeCells:[{band:slopeBand(p.grade),label:labels[slopeBand(p.grade)],mode:p.mode,seconds:p.seconds,blocks:Math.floor(p.meters/50),meters:p.meters,grade:p.grade,altitude:p.altitude,minAltitude:p.altitude-10,maxAltitude:p.altitude+10,enough:p.seconds>=60&&p.meters>=150,speed:3.6*p.meters/p.seconds,vam:p.vam,heart:p.heartSeconds===p.seconds?p.heart:null,cadence:p.cadenceSeconds===p.seconds?p.cadence:null,ratio:p.ratio,heartCoverage:100*p.heartSeconds/p.seconds,cadenceCoverage:100*p.cadenceSeconds/p.seconds,ratioCoverage:p.ratio===null?0:100,partial:{heart:p.heartSeconds>0&&p.heartSeconds<p.seconds?{value:p.heart,coverage:100*p.heartSeconds/p.seconds}:null,cadence:p.cadenceSeconds>0&&p.cadenceSeconds<p.seconds?{value:p.cadence,coverage:100*p.cadenceSeconds/p.seconds}:null,ratio:null}}]});
  baseRows.push({kind:'road',startMs,timerMs:180000,elapsedMs:240000,distanceCm:80000,ascentMeters:40,date:localDay(startMs)});
 }
 for(const r of empty){const start=time(r.date),startMs=epoch+start*1000;rows.set(id(r.id),{source:'coros',kind:r.kind,start,timerMs:180000,geometrySeconds:0,passages:[],slopeCells:[]});baseRows.push({kind:r.kind,startMs,timerMs:180000,elapsedMs:240000,distanceCm:r.distanceCm,ascentMeters:r.ascentMeters,date:localDay(startMs)})}
 baseRows.sort((a,b)=>a.startMs-b.startMs);
 const {groups,unlocated,ambiguous}=groupPassages(sorted),catalog={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,roadGradeVerified:false,roadCount:baseRows.filter(r=>r.kind==='road').length,withGeometry:sorted.length,withPassages:sorted.length,passages:sorted.length,unlocated:unlocated.length,ambiguous:ambiguous.length,groups:groups.map(g=>({passageCount:g.passages.length})),evidence:groups};
 const base={schema:'R26A-calendar-v1',activationAuthorized:false,archiveCompletenessKnown:false,asOf:localDay(now),first:baseRows[0].date,last:baseRows.at(-1).date,rows:baseRows};
 return attach(reconcile(base,catalog,rows,now),rows);
}
const currentMs=p=>epoch+(p.start-30)*1000,measure=(v,k)=>v.measures.find(m=>m.key===k);
import {project as combine,describe as periodDetail,periods} from './view.mjs';
import {project as narrative} from '../history-narrative/view.mjs';
import * as quality from '../history-qualities/view.mjs';
import {empty} from '../context-migration/legacy/banc-r10s-wellbeing-journal/journal.mjs';
const state={schema:'R25C-pilot-v1',revision:0,journal:empty()};
function n(v){
 const calendar={...v.climbs.base,rows:v.climbs.base.rows.map(r=>{
  const cells=v.slopeByRide.get(r.startMs)??[],ps=v.byRide.get(r.startMs)??[],seconds=cells.reduce((s,c)=>s+c.seconds,0);
  return {...r,quality:{mode:cells[0]?.mode??'strict',seconds:{observed:180,heart:0,cadence:0,positiveCadence:0,power:0,positivePower:0,roadGeometry:seconds},thresholdSeconds:0,zoneSeconds:{belowRest:0,under50:0,'50to60':0,'60to70':0,'70to80':0,'80to90':0,'90to100':0,aboveMax:0},blockSeconds:seconds,climbSeconds:ps.reduce((s,p)=>s+p.seconds,0),climbCount:ps.length}};
 })};
 return narrative({schema:'R26B-qualities-v1',activationAuthorized:false,objectiveInferred:false,reference:{threshold:158},calendar},state,null,now);
}
const current={unit:'month',kind:'road',key:'2026-12'};
test('absence of same calendar period never suppresses independent slope and cardiac comparisons',()=>{
 const a=pass(1,'2026-11-29T12:00:00Z',{altitude:130}),b=pass(2,'2026-12-03T12:00:00Z',{altitude:150,heart:137});
 const v=input([a,b]),d=periodDetail(combine(n(v),v),current),m=d.slopes[0].measures.find(x=>x.metric.key==='heart');
 assert.equal(d.calendarComparison.status,'INSUFFISANT');assert.equal(d.period.count,1);assert.equal(d.archiveCount,2);assert.equal(m.metric.current,137);assert.equal(m.metric.level,'near');assert.equal(m.metric.reference.median,130);assert.equal(d.passages,1);assert.equal(d.fitnessChangeInferred,false);
});
test('latest available measure per band remains visible despite newer sensor-free ride; never select by value',()=>{
 const a=pass(1,'2026-11-29T12:00:00Z',{heart:126}),b=pass(2,'2026-12-01T12:00:00Z',{heart:140}),c=pass(3,'2026-12-02T12:00:00Z',{heart:130}),e=pass(4,'2026-12-03T12:00:00Z',{heartSeconds:0});
 const v=input([a,b,c,e]),d=periodDetail(combine(n(v),v),current),g=d.slopes[0],m=g.measures.find(x=>x.metric.key==='heart'),speed=g.measures.find(x=>x.metric.key==='speed');
 assert.equal(g.count,3);assert.equal(m.observedCount,2);assert.equal(m.startMs,currentMs(c));assert.equal(m.latestStartMs,currentMs(e));assert.equal(m.metric.current,130);assert.equal(speed.startMs,currentMs(e));assert.equal(m.metric.reference.days,2);assert.equal(m.metric.reference.sources[0].activityStartMs,currentMs(b));assert.equal(m.metric.reference.sources[1].activityStartMs,currentMs(a));
});
test('mixed modes and practice not pooled; partial observation retained, empty selection not zero training',()=>{
 const ps=[pass(1,'2026-12-01T12:00:00Z',{mode:'conditional-candidate'}),pass(2,'2026-12-02T12:00:00Z',{heartSeconds:40})],v=input(ps,[{id:5,date:'2026-12-03T12:00:00Z',kind:'indoor',distanceCm:null,ascentMeters:null}]),w=combine(n(v),v);
 const d=periodDetail(w,{...current,kind:'all'});assert.equal(d.sessions.length,2);assert.equal(d.slopes.length,2);
 const m=d.slopes.find(s=>s.mode==='strict').measures.find(x=>x.metric.key==='heart');assert.equal(m.metric.status,'partial-current');assert.equal(m.metric.partial.coverage,50);
 const nothing=periodDetail(w,{...current,kind:'virtual'});assert.equal(nothing.period.count,0);assert.equal(nothing.sessions.length,0);assert.equal(nothing.slopes.length,0);assert.equal(nothing.archiveCount,3);
 assert.throws(()=>periodDetail(w,{...current,key:'2024-01'}),/PERIODE/);
});
test('mismatched quality and comparison inventories fail closed',()=>{
 const v=input([pass(1,'2026-12-01T12:00:00Z')]),z=n(v);z.qualities.calendar.rows[0].quality.blockSeconds++;
 assert.throws(()=>combine(z,v),/GEOMETRIE/);
});
test('real primary FIT fixture reconciles both projections and exposes slope and period refs without GPS',async()=>{
 const {seed,collection}=await readBackup(await fixture()),qr=new Map(),qp=new Map(),cr=new Map(),cp=new Map();let profile;
 const analytics=await inspectCollection(seed,collection.files,{onProfile:p=>profile=p,onPrimary:r=>{quality.capture(qr,qp,r,profile);capture(cr,cp,r)}});
 const s={catalog:collection.catalog,activities:cr.size,added:1,analytics,activationAuthorized:false};
 const q=quality.project(s,qr,qp,profile,now),v=project(s,cr,cp,now),w=combine(narrative(q,state,null,now),v),p=periods(w,{unit:'month',kind:'road'}).findLast(p=>p.count>0);
 const d=periodDetail(w,{unit:'month',kind:'road',key:p.key});
 assert.equal(d.period.count,2);assert.equal(d.slopeSessions,2);assert.equal(d.archiveCount,2);assert.equal(d.activationAuthorized,false);assert.ok(d.slopes.some(g=>g.measures.some(m=>m.metric.key==='heart'&&m.metric.current!==null)));assert.ok(!JSON.stringify(d).includes('passageKey'));
});

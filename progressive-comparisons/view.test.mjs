import test from 'node:test';
import assert from 'node:assert/strict';
import {groupPassages} from '../climb-catalog/catalog-evidence-r24d.mjs';
import {reconcile} from '../history-climbs/view.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {attach,describe,inventory,capture,project} from './view.mjs';
import {slopeBand} from './slopes.mjs';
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
test('120 primary road sessions searched, absent GPS does not block geometry-based references',()=>{
 const end=Date.parse('2026-12-19T12:00:00Z'),ps=Array.from({length:120},(_,i)=>pass(i+1,new Date(end-(119-i)*86400000).toISOString(),{seconds:80+i%5,grade:5+(i%3)*.1}));
 const v=input(ps),d=describe(v,currentMs(ps.at(-1)));
 assert.equal(inventory(v).count,120);assert.equal(d.passage.search.priorAll,119);assert.equal(d.passage.search.exact,0);assert.equal(d.passage.search.near,119);
 assert.equal(measure(d.passage,'vam').level,'near');assert.equal(measure(d.passage,'vam').reference.days,119);assert.equal(measure(d.passage,'seconds').level,'context');assert.equal(measure(d.activity,'speed').reference.days,119);
 assert.ok(!JSON.stringify(d).includes('samples'));assert.equal(d.fitnessChangeInferred,false);assert.equal(d.optimalCadenceInferred,false);
});
test('exact VAM retained, unavailable exact FC falls back independently, partial cadence explicitly observed',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z',{located:true,heartSeconds:0}),b=pass(2,'2026-12-02T12:00:00Z',{located:true,shift:100}),c=pass(3,'2026-12-03T12:00:00Z',{located:true,cadenceSeconds:40});
 const d=describe(input([a,b,c]),currentMs(c)).passage;
 assert.equal(measure(d,'vam').level,'exact');assert.equal(measure(d,'heart').level,'near');assert.equal(measure(d,'heart').reference.days,1);assert.equal(measure(d,'heart').reference.sources[0].startMs,epoch+b.start*1000);
 assert.equal(measure(d,'cadence').status,'partial-current');assert.equal(measure(d,'cadence').partial.value,90);assert.equal(measure(d,'cadence').partial.coverage,50);
});
test('similar slope on different lengths, and broad context when slope differs',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z',{meters:900,grade:6.2}),b=pass(2,'2026-12-02T12:00:00Z',{grade:5});
 const d=describe(input([a,b]),currentMs(b)).passage;assert.equal(measure(d,'speed').level,'slope');assert.equal(measure(d,'seconds').level,'context');
 const x=pass(3,'2026-12-01T12:00:00Z',{grade:11});const e=describe(input([x,b]),currentMs(b)).passage;assert.equal(measure(e,'vam').level,'context');assert.equal(measure(e,'vam').descriptiveOnly,true);
});
test('historical activity retains its measurements; later context not a prior reference',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z'),b=pass(2,'2026-12-02T12:00:00Z');
 const d=describe(input([a,b]),currentMs(a)).passage,m=measure(d,'vam');
 assert.equal(m.status,'context-only');assert.equal(m.reference,null);assert.equal(m.current,a.vam);assert.equal(m.supplementaryContexts[0].label,'later');assert.equal(m.supplementaryContexts[0].summary.days,1);
});
test('same-day and other timer qualification context separated, never passed off as longitudinal comparison',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z',{mode:'conditional-candidate'}),b=pass(2,'2026-12-02T10:00:00Z'),c=pass(3,'2026-12-02T12:00:00Z');
 const v=describe(input([a,b,c]),currentMs(c)).passage,m=measure(v,'vam');
 assert.equal(v.search.sameDay,1);assert.equal(v.search.otherModes['conditional-candidate'],1);assert.equal(m.reference,null);assert.deepEqual(m.supplementaryContexts.map(x=>x.label),['same-day','mode:conditional-candidate']);
});
test('activity without candidate climb still compared by practice, missing distance does not suppress duration',()=>{
 const empty=[{id:10,date:'2026-12-01T15:00:00Z',kind:'indoor',distanceCm:null,ascentMeters:null},{id:11,date:'2026-12-02T15:00:00Z',kind:'indoor',distanceCm:null,ascentMeters:null},{id:12,date:'2026-12-01T17:00:00Z',kind:'road',distanceCm:80000,ascentMeters:40}];
 const d=describe(input([],empty),Date.parse(empty[1].date));
 assert.equal(d.passage,null);assert.equal(d.activity.archiveSameType,1);assert.equal(measure(d.activity,'hours').reference.days,1);assert.equal(measure(d.activity,'speed').status,'missing-current');
});
test('archive enrichment upgrades individual comparison tiers without algorithmic self-training',()=>{
 const old=pass(1,'2026-12-01T12:00:00Z',{grade:12}),near=pass(2,'2026-12-02T12:00:00Z'),exact=pass(3,'2026-12-03T12:00:00Z',{located:true}),cur=pass(4,'2026-12-05T12:00:00Z',{located:true});
 const level=ps=>measure(describe(input(ps),currentMs(cur)).passage,'vam').level;
 assert.equal(level([old,cur]),'context');assert.equal(level([old,near,cur]),'near');assert.equal(level([old,near,exact,cur]),'exact');
});
test('primary FIT fixture with absent GPS receives geometry comparison from earlier FIT',async()=>{
 const {seed,collection}=await readBackup(await fixture()),rows=new Map(),periodRows=new Map();
 await inspectCollection(seed,collection.files,{onPrimary:r=>capture(rows,periodRows,r)});
 const view=project({catalog:collection.catalog,activities:rows.size,added:1,activationAuthorized:false},rows,periodRows,now);
 const inv=inventory(view),d=describe(view,inv.activities[0].startMs);
 assert.equal(inv.count,2);assert.equal(d.passage.search.exact,0);const m=measure(d.passage,'vam');assert.equal(m.status,'context-only');assert.equal(m.supplementaryContexts[0].label,'same-day');assert.equal(m.supplementaryContexts[0].summary.days,1);assert.equal(d.recordAuthorized,false);
});

test('similar slope and altitude across unrelated routes yields FC, speed and cadence references',()=>{
 const a=pass(1,'2026-12-01T12:00:00Z',{grade:4.4,altitude:130}),b=pass(2,'2026-12-02T12:00:00Z',{grade:4.6,altitude:150,heart:140,cadence:95});
 const d=describe(input([a,b]),currentMs(b)),s=d.slopes[0];
 assert.equal(d.passage.search.exact,0);assert.equal(measure(s,'heart').level,'near');assert.equal(measure(s,'heart').current,140);assert.equal(measure(s,'heart').reference.median,130);assert.equal(measure(s,'altitude').reference.median,130);assert.equal(measure(s,'cadence').current,95);
 const h=pass(3,'2026-12-01T12:00:00Z',{grade:4.4,altitude:900});assert.equal(measure(describe(input([h,b]),currentMs(b)).slopes[0],'heart').level,'slope');
});
test('short real FIT retains slope measures without a long candidate climb; R23E qualified band agrees on duration',()=>{
 for(const elapsed of [20,100]){
  const raw=new Uint8Array(qualifiedFixture({elapsed,grade:5,hr:130,cad:90})),m=readFIT(raw.slice().buffer),gate=selectGate(m),q=qualify(m,'road',{gate}),s=m.find(x=>x.global===18).fields,rows=new Map(),pr=new Map();
  capture(rows,pr,{id:id(99),source:'coros',kind:'road',start:s[2],timerMs:s[8],ascent:s[22],messages:m,gate,ordered:q.ordered,geometrySeconds:q.result.seconds.roadGeometry});
  const r=rows.get(id(99)),g=r.slopeCells.find(c=>c.label==='5–6 %'),ref=analyzeSlopes(raw,'road').groups.find(c=>c.slope==='5–6 %');
  assert.equal(g.seconds,ref.seconds);assert.equal(g.blocks,ref.blocks);assert.equal(g.enough,ref.displayable);assert.equal(g.heart,130);assert.ok(g.speed>0);assert.ok(Number.isFinite(g.altitude));
  if(elapsed===20){assert.equal(r.passages.length,0);assert.equal(g.enough,false)}
 }
});

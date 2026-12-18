import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {analyzeClimbs} from '../climb-catalog/segments-v2.mjs';
import {analyzePacing,compareSections} from './view.mjs';
const id='c'.repeat(64),bytes=o=>new Uint8Array(qualifiedFixture(o));
test('same candidates as catalogue, complete non-overlapping thirds and observed changes only',()=>{
 const raw=bytes({elapsed:300,grade:5,edit:p=>({...p,hr:p.i<100?120:p.i<200?130:140,cad:p.i<150?90:95})});
 const a=analyzeClimbs(raw,'road',id),v=analyzePacing(raw,'road',id),p=v.passages[0];
 assert.equal(v.passages.length,a.passages.length);assert.equal(p.meters,a.passages[0].meters);assert.equal(p.seconds,p.parts.reduce((s,x)=>s+x.seconds,0));assert.equal(p.parts.length,3);assert.equal(p.parts[0].from,p.from);assert.equal(p.parts[2].to,p.to);assert.equal(p.parts[0].to,p.parts[1].from);assert.equal(p.parts[1].to,p.parts[2].from);assert.ok(p.comparisons.every(x=>x.comparable));assert.ok(p.comparisons[1].heartDelta>0);assert.equal(p.comparisons[1].speedDelta,0);assert.equal(p.pacingVerdict,null);assert.equal(v.fitnessChangeInferred,false);
});
test('pente variable interdit les écarts sportifs malgré un même passage',()=>{
 const raw=bytes({elapsed:300,edit:p=>({...p,alt:100+Math.min(p.i,100)*.18+Math.max(0,Math.min(p.i-100,100))*.30+Math.max(0,p.i-200)*.42})});
 const p=analyzePacing(raw,'road',id).passages[0];assert.ok(p.comparisons.some(x=>x.reason==='PENTE'));assert.ok(p.comparisons.filter(x=>!x.comparable).every(x=>x.speedDelta===null&&x.heartDelta===null));
});
test('coverage missing: observed FC and cadence not inferred in comparison',()=>{
 const raw=bytes({elapsed:300,edit:p=>({...p,hr:p.i<80?null:130,cad:p.i<80?null:90})});
 const p=analyzePacing(raw,'road',id).passages[0];assert.ok(p.parts[0].heartSeconds<p.parts[0].seconds);assert.equal(p.comparisons[1].heartDelta,null);assert.equal(p.comparisons[1].cadenceDelta,null);assert.equal(p.comparisons[1].ratioDelta,null);assert.equal(p.comparisons[1].speedDelta,0);
});
test('short sections, non-strict mode and indoor data do not manufacture comparisons',()=>{
 const raw=bytes({elapsed:70,grade:5}),v=analyzePacing(raw,'road',id);assert.equal(v.passages.length,1);assert.ok(v.passages[0].comparisons.every(x=>x.reason==='DUREE'));
 const [a,b]=v.passages[0].parts;assert.equal(compareSections(a,b,'conditional-candidate').reason,'CHRONOMETRE');assert.equal(analyzePacing(raw,'indoor',id).passages.length,0);
});
test('paused and broken runs do not bridge into longer climbs',()=>{
 const raw=bytes({elapsed:140,timer:100,windows:[[0,50],[90,140]]}),v=analyzePacing(raw,'road',id);assert.equal(v.passages.length,0);
 const missing=bytes({elapsed:100,edit:r=>r.i===50?null:r});assert.equal(analyzePacing(missing,'road',id).passages.length,0);
});

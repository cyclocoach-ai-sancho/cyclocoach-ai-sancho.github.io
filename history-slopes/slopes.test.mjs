import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {analyzeSlopes,labels} from './slopes.mjs';
const go=(options,kind='road')=>analyzeSlopes(new Uint8Array(qualifiedFixture(options)),kind);
test('5% FIT geometry is descriptive, speed and VAM use same blocks',()=>{
 const r=go({elapsed:100,grade:5,hr:130,cad:90}),g=r.groups.find(x=>x.slope==='5–6 %');
 assert.equal(g.displayable,true);assert.equal(g.seconds,99);assert.equal(g.blocks,11);assert.ok(Math.abs(g.speed-21.6)<1e-8);assert.ok(Math.abs(g.vam-1080)<10);assert.equal(g.heart,130);assert.equal(g.cadence,90);assert.equal(g.positiveCadence,90);assert.ok(Math.abs(g.ratio-g.vam/130)<1e-10);
 assert.equal(r.geometrySeconds,99);assert.equal(r.cohorts.length,1);assert.equal(r.cohorts[0].cadence,'90–94');assert.equal(r.optimalCadence,null);assert.equal(r.activationAuthorized,false);assert.deepEqual(r.groups.map(x=>x.slope),labels);
});
test('flat and descent never get ascent VAM or ratio',()=>{
 for(const [grade,label] of [[0,'0 %'],[-5,'Descente']]){
  const r=go({elapsed:100,grade}),g=r.groups.find(x=>x.slope===label);assert.equal(g.displayable,true);assert.equal(g.vam,null);assert.equal(g.ratio,null);
 }
});
test('zero cadence admissible, missing HR cannot produce paired ratio or class',()=>{
 const r=go({elapsed:100,grade:5,edit:p=>({...p,hr:null,cad:0})}),g=r.groups.find(x=>x.slope==='5–6 %');
 assert.equal(g.cadence,0);assert.equal(g.positiveCadence,null);assert.equal(g.heart,null);assert.equal(g.ratio,null);assert.equal(r.cohorts.length,0);assert.equal(g.displayable,true);
});
test('insufficient blocks, indoor, or absent clock cannot give slope figures',()=>{
 for(const [opts,kind] of [[{elapsed:20},'road'],[{elapsed:100,sub:6},'indoor'],[{elapsed:100,events:false},'road']]){
  const r=go(opts,kind);assert.ok(r.groups.every(x=>x.vam===null&&x.speed===null));assert.equal(r.cohorts.length,0);
 }
});
test('partial heart observations are not extrapolated to full climb',()=>{
 const r=go({elapsed:100,grade:5,edit:p=>({...p,hr:p.i<40?130:null})}),g=r.groups.find(x=>x.slope==='5–6 %');
 assert.ok(g.pairedHeartSeconds<60);assert.equal(g.ratio,null);assert.ok(g.vam>0);
});

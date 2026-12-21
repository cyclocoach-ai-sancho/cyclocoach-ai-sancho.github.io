import test from 'node:test';import assert from 'node:assert/strict';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {analysisBand,analysisInterval,policyId} from '../coach-altitude-evidence/grade-analysis-policy-v2.mjs';
import {analyzeSlopesV2} from './slopes-v2.mjs';
import {analyzeSlopes} from './slopes.mjs';
import {compareCadencesV2} from './cadence-cohorts-v2.mjs';
const go=(grade,edit=p=>p)=>analyzeSlopesV2(new Uint8Array(qualifiedFixture({elapsed:100,grade,dx:10,speed:36,edit})),'road');
test('raw signed boundaries: minus one descends, zero flat, plus one climbs, fractions not rounded',()=>{
 for(const [g,b,k] of [[-1,0,'DESCENTE'],[-1.001,0,'DESCENTE'],[-.999,1,'QUASI-PLAT-NEGATIF'],[-.6,1,'QUASI-PLAT-NEGATIF'],[0,1,'PLAT-0'],[.6,1,'QUASI-PLAT-POSITIF'],[.999,1,'QUASI-PLAT-POSITIF'],[1,2,'MONTEE'],[2,2,'MONTEE'],[3,3,'MONTEE'],[5,4,'MONTEE'],[7,5,'MONTEE'],[9,6,'MONTEE'],[11,7,'MONTEE']]){
  const r=analysisBand(g);assert.equal(r.band,b,String(g));assert.equal(r.kind,k);assert.equal(r.raw,g);assert.equal(r.qualified,false);assert.equal(r.cadenceTarget,null)
 }
 assert.equal(analysisBand(null).band,null);assert.equal(analysisBand(NaN).band,null);assert.equal(analysisBand(31).band,null);
});
test('uncertainty crossing either signed threshold remains unclassifiable, no cadence activation',()=>{
 for(const g of [-1,1]){const r=analysisInterval({grade:g,lower:g-.15,upper:g+.15});assert.equal(r.stableBand,null);assert.equal(r.qualified,false);assert.equal(r.activationAuthorized,false);assert.equal(r.voiceAllowed,false)}
 assert.equal(analysisInterval({grade:1.3,lower:1.1,upper:1.5}).stableBand,2);
});
test('real FIT decoding on synthetic traces: exact +1 and -1 count, 0 stays flat, VAM and ratio only ascent',()=>{
 for(const [g,i] of [[-1,0],[0,1],[1,2],[5,4]]){
  // 20m/s? dx=10 m/sec gives 50 m blocks. Exact 1% at 50 m=0.5 m,
  // FIT altitude has 0.2m resolution, so use 12 m/sec and 60m blocks
  // with 0.6m rise to preserve the exact boundary.
  const raw=new Uint8Array(qualifiedFixture({elapsed:100,grade:g,dx:12,speed:43.2}));
  const r=analyzeSlopesV2(raw,'road'),old=analyzeSlopes(raw,'road');const row=r.groups[i];assert.ok(row.seconds>=60,String(g));assert.equal(row.displayable,true);assert.equal(row.cadence,90);assert.equal(row.heart,130);assert.equal(r.geometrySeconds,old.geometrySeconds);assert.equal(r.policyId,policyId);assert.equal(r.activationAuthorized,false);assert.equal(r.optimalCadence,null);assert.equal(row.vam!==null,i>=2);assert.equal(row.ratio!==null,i>=2);
  if(g===1)assert.ok(r.cohorts.some(x=>x.slope==='1–2 %'&&x.vam>0));
  if(g===0)assert.equal(r.neutralSeconds.exactZero,r.geometrySeconds);
 }
});
test('positive and negative subthreshold behavior remains distinct from exact zero, and no fabricated VAM',()=>{
 for(const g of [-.6,.6]){
  const r=go(g);assert.equal(r.groups[0].seconds,0);assert.equal(r.groups[2].seconds,0);assert.ok(r.groups[1].displayable);assert.equal(r.groups[1].vam,null);assert.equal(r.groups[1].ratio,null);assert.equal(r.neutralSeconds.exactZero,0);assert.equal(r.neutralSeconds[g<0?'underOneNegative':'underOnePositive'],r.geometrySeconds);assert.ok(r.cohorts.every(x=>x.slope==='0 % / quasi-plat'))
 }
});
test('no geometry or cadence cohort invented when altitude or HR/cadence missing',()=>{
 const r=go(1,p=>({...p,alt:null}));assert.equal(r.geometrySeconds,0);assert.equal(r.cohorts.length,0);assert.ok(r.groups.every(x=>x.speed===null));
 const s=go(5,p=>({...p,hr:null,cad:0}));assert.equal(s.groups[4].cadence,0);assert.equal(s.groups[4].positiveCadence,null);assert.equal(s.groups[4].ratio,null);assert.equal(s.cohorts.length,0)
});

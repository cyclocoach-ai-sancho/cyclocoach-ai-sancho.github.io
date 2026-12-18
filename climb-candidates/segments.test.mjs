import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {analyzeClimbs,geometryBlocks,candidatesFromBlocks} from './segments.mjs';
import {analyzeSlopes} from '../history-slopes/slopes.mjs';
const id='a'.repeat(64),bytes=options=>new Uint8Array(qualifiedFixture(options));
test('same geometry as R23E, significant climb, stable passage identity, no implied location or record',()=>{
 const raw=bytes({elapsed:100,grade:5}),v=analyzeClimbs(raw,'road',id),p=v.passages[0];
 assert.equal(v.geometrySeconds,analyzeSlopes(raw,'road').geometrySeconds);assert.equal(v.passages.length,1);assert.ok(p.meters>=300&&p.netRise>=15&&p.grade>=2.5&&p.seconds>=60);assert.equal(p.heart,130);assert.equal(p.cadence,90);assert.equal(p.gpsPresent,false);assert.equal(p.geographicIdentity,null);assert.equal(p.recordAuthorized,false);assert.equal(v.roadGradeVerified,false);assert.equal(p.passageKey,analyzeClimbs(raw,'road',id).passages[0].passageKey);
});
test('flat, descent, short ramp, interior, and missing chronometry do not produce significant road climbs',()=>{
 for(const [options,kind] of [[{elapsed:100,grade:0},'road'],[{elapsed:100,grade:-5},'road'],[{elapsed:30,grade:8},'road'],[{elapsed:100,grade:5},'indoor'],[{elapsed:100,grade:5,events:false},'indoor']]){
  assert.equal(analyzeClimbs(bytes(options),kind,id).passages.length,0);
 }
});
test('gaps and pauses split short climbs, incomplete sensors not imputed',()=>{
 const missing=bytes({elapsed:100,edit:r=>r.i===50?null:r});assert.equal(analyzeClimbs(missing,'road',id).passages.length,0);
 const noHR=bytes({elapsed:100,edit:r=>({...r,hr:r.i<15?null:r.hr,cad:null})}),p=analyzeClimbs(noHR,'road',id).passages[0];assert.ok(p.heartSeconds<p.seconds);assert.equal(p.ratio,null);assert.equal(p.cadence,null);assert.equal(p.cadenceSeconds,0);
 const paused=bytes({elapsed:140,timer:100,windows:[[0,50],[90,140]]});assert.equal(analyzeClimbs(paused,'road',id).passages.length,0);
});
function rows(gradeBlocks){
 let altitude=100;return Array.from({length:gradeBlocks.length*10+1},(_,i)=>{if(i)altitude+=5*gradeBlocks[Math.floor((i-1)/10)]/100;return {time:i+1000,distance:i*5,alt:altitude,hr:130,cadence:90,lat:48+i*.00002,lon:2}});
}
test('one flat bridge is accepted only between strong blocks; descent and multiple flats separate',()=>{
 const pass=grades=>candidatesFromBlocks(geometryBlocks(rows(grades),[[1000,1000+grades.length*10]]),id,'strict');
 const p=pass([5,5,5,0,5,5,5]);assert.equal(p.length,1);assert.equal(p[0].meters,350);assert.equal(p[0].gpsPresent,true);
 assert.equal(pass([5,5,5,0,0,5,5,5]).length,0);
 assert.equal(pass([5,5,5,-1,5,5,5]).length,0);
 const tail=pass([5,5,5,5,5,5,0]);assert.equal(tail[0].meters,300);
});
test('invalid geometry and interruption cannot be bridged',()=>{
 const r=rows([5,5,5,5,5,5,5]);r[35].alt=null;assert.equal(candidatesFromBlocks(geometryBlocks(r,[[1000,1070]]),id,'strict').length,0);assert.throws(()=>geometryBlocks(r,[[1000,1070]],()=>false),{message:'INTERROMPU'});
});

test('adjacent chronometer windows remain distinct even without a timestamp gap',()=>{const r=rows([5,5,5,5,5,5,5,5]);assert.equal(candidatesFromBlocks(geometryBlocks(r,[[1000,1040],[1040,1080]]),id,'strict').length,0)});

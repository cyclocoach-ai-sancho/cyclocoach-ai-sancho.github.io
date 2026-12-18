import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIndoor,select} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../migration/legacy/banc-r9j-collection/reader.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {createPower,observePower,finishPower} from '../migration/legacy/banc-r8l-puissance/power.mjs';
import {createDrift,observeDrift,finishDrift} from '../migration/legacy/banc-r8o-derive/drift.mjs';
import {selectGate,qualify,empty,aggregate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
function sample(n,watts=175){
 const p=createPower(),d=createDrift(),timing=empty();
 for(let i=0;i<n;i++){
  const m=readFIT(qualifiedFixture({sub:5,elapsed:3700,start:1165399200+i*86400,grade:0,edit:r=>({...r,hr:r.i<1200?130:135})}));
  for(const a of m.filter(m=>m.global===20))a.fields[7]=watts;
  const gate=selectGate(m),q=qualify(m,'indoor',{gate});aggregate(timing.indoor,q);
  observePower(p,m,'indoor','synthetic-'+i,gate,q.ordered);observeDrift(d,m,'indoor','synthetic-'+i,gate,q.ordered);
 }
 const a=finishPower(p,timing.indoor),b=finishDrift(d,timing.indoor);
 return {schema:'R8O-history-drift-v1',readOnly:true,allFitIntegrityVerified:true,primaryCountedOnce:true,learningEligible:false,gridChangeAuthorized:false,powerHistory:a.summary,powerSport:a.sport,driftHistory:b.summary,driftSport:b.sport,timing,primary:{indoor:{files:n}}};
}
test('real synthetic archive with one indoor FIT, no power: absence rather than invented watts',async()=>{
 const {seed,collection}=await readBackup(await fixture());const raw=await inspectCollection(seed,[...collection.files,new Blob([qualifiedFixture({sub:5,start:1165399200+86400})])]);
 const v=projectIndoor(raw,1),g=select(v,'strict');assert.equal(g.files,1);assert.equal(g.filesWithPower,0);assert.ok(g.power.every(x=>x.watts===null));assert.equal(g.drift.available,false);
});
test('existing power and drift engines: three independent sessions, all durations, no FTP',()=>{
 const raw=sample(3),before=JSON.stringify(raw),v=projectIndoor(raw,3),g=select(v,'strict');assert.equal(JSON.stringify(raw),before);assert.equal(g.filesWithPower,3);assert.ok(g.power.every(x=>x.watts===175&&x.files===3));assert.equal(g.drift.filesWithComparable,3);assert.equal(g.drift.available,true);assert.ok(g.drift.driftPercent>0);assert.equal(v.ftpEstimated,false);assert.equal(v.roadPowerEstimated,false);assert.equal(v.recoveryEstimated,false);
});
test('two sessions withhold median; zero watts is a valid observation not absence',()=>{
 const g=select(projectIndoor(sample(2),2),'strict');assert.equal(g.drift.available,false);assert.equal(g.drift.driftPercent,null);
 const zero=select(projectIndoor(sample(1,0),1),'strict');assert.equal(zero.filesWithPower,1);assert.ok(zero.power.every(x=>x.watts===0));assert.equal(zero.drift.comparable,0);
});
test('rejects forged power, drift and count',()=>{
 const raw=sample(1);assert.throws(()=>projectIndoor(raw,2));raw.powerSport.strict[60]=2500;assert.throws(()=>projectIndoor(raw,1),{message:'PUISSANCE-COURBE'});
 const a=sample(2);a.driftSport.strict.driftPercent=2;assert.throws(()=>projectIndoor(a,2),{message:'DERIVE-MEDIANE'});
});

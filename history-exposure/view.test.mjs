import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExposure,select} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../migration/legacy/banc-r9j-collection/reader.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
async function archive(){
 const {seed,collection}=await readBackup(await fixture());
 const files=[...collection.files,new Blob([qualifiedFixture({start:1165399200-14*86400})]),new Blob([qualifiedFixture({start:1165399200-35*86400})]),new Blob([qualifiedFixture({start:1165399200-60*86400})])];
 return inspectCollection(seed,files);
}
test('real synthetic archive: disjoint 7/21/14 and rolling 42 days without double count',async()=>{
 const raw=await archive(),before=JSON.stringify(raw),v=projectExposure(raw,raw.catalogSource,'2026-12-18',5),g=select(v,'road','strict');
 assert.equal(JSON.stringify(raw),before);assert.equal(v.activityCount,5);assert.equal(g.recent.files,2);assert.equal(g.prior.files,1);assert.equal(g.older.files,1);assert.equal(g.long.files,4);assert.ok(Math.abs(g.long.equivalentMinutes-g.recent.equivalentMinutes-g.prior.equivalentMinutes-g.older.equivalentMinutes)<1e-8);assert.ok(g.recent.meanReservePercent>0);assert.equal(v.recoveryEstimated,false);assert.equal(v.fitnessChangeInferred,false);assert.equal(v.activationAuthorized,false);assert.ok(!JSON.stringify(v).includes(raw.catalogSource[0]));
});
test('unavailable exposure is null, modes isolated, dates are anchored not current',async()=>{
 const raw=await archive(),v=projectExposure(raw,raw.catalogSource,'2026-12-18',5),g=select(v,'road','declared-only');
 assert.ok(v.ageDays>0);assert.equal(g.recent.equivalentMinutes,null);assert.equal(g.recent.meanReservePercent,null);assert.equal(g.recent.coveragePercent,null);assert.equal(g.relativeVolumePercent,null);assert.equal(v.periods.recent[1],v.anchor);
 const indoor=select(v,'indoor','strict');assert.equal(indoor.long.files,0);assert.equal(indoor.long.equivalentMinutes,null);
});
test('rejects forged integrals, incomplete inventory, missing index and future anchor',async()=>{
 const raw=await archive(),src=raw.catalogSource;assert.throws(()=>projectExposure(raw,src,'2026-12-18',4));assert.throws(()=>projectExposure(raw,src,'2020-01-01',5));
 const clone=structuredClone(raw);clone.indexSport['7'].road.strict.equivalentMinutes=9999;assert.throws(()=>projectExposure(clone,src,'2026-12-18',5),{message:'INDICE'});
 delete raw.indexSport['42'].road.strict;assert.throws(()=>projectExposure(raw,src,'2026-12-18',5),{message:'COUVERTURE'});
});

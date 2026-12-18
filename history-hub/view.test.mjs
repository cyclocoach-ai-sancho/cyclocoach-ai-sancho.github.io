import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {buildCatalog} from '../migration/legacy/banc-r9j-collection/collection.mjs';
import {inspectCollection} from '../supplement/collection-reader-r23g.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {capture} from '../history-periods/view.mjs';
import {openPrimary} from '../history-detail/source.mjs';
import {inspectPrimary} from '../history-detail/detail.mjs';
import {observed} from '../history-analysis/observed.mjs';
import {inspectEnergy} from '../history-analysis/energy.mjs';
import {analyzeSlopes} from '../history-slopes/slopes.mjs';
async function sample(){
 const {seed,collection}=await readBackup(await fixture()),files=[...collection.files,new Blob([qualifiedFixture({start:1165502800})])],captured=new Map();
 const catalog=await buildCatalog(seed,files),analytics=await inspectCollection(seed,files,{onPrimary:r=>capture(captured,r)}),s={seed,files,catalog,analytics,activities:catalog.manifest.activities.length,added:1,activationAuthorized:false};
 const a=catalog.manifest.activities.slice().sort((x,y)=>JSON.parse(y.reviewKey)[0]-JSON.parse(x.reviewKey)[0])[0],raw=await openPrimary(s,a);
 const detail={startMs:631065600000+JSON.parse(a.reviewKey)[0]*1000,fit:await inspectPrimary(raw,a),observed:observed(raw,a.kind),energy:await inspectEnergy(s,a,raw,null),slopes:analyzeSlopes(raw,a.kind)};
 return {s,captured,detail};
}
test('real synthetic archive: one shared rebuild and concordant detail and historical reports',async()=>{
 const {s,captured,detail}=await sample(),v=summarize(s,captured,'2026-12-18',detail);
 assert.equal(v.total,3);assert.equal(v.counts.road,3);assert.equal(v.represented,4);assert.equal(v.month.count,3);assert.equal(v.year.count,3);assert.equal(v.last.heart,130);assert.equal(v.last.energyStatus,'unavailable');assert.equal(v.indoor.files,0);assert.equal(v.activationAuthorized,false);assert.equal(v.fitnessChangeInferred,false);assert.ok(!JSON.stringify(v).includes(s.catalog.manifest.activities[0].id));assert.ok(!('rows' in v.month));
});
test('refuses mismatched latest session, missing observation, activation and duplicated inventory',async()=>{
 const {s,captured,detail}=await sample();assert.throws(()=>summarize(s,captured,'2026-12-18',{...detail,startMs:0}),{message:'DERNIER-FIT'});
 assert.throws(()=>summarize(s,captured,'2026-12-18',{...detail,observed:{...detail.observed,timerMs:0}}),{message:'DERNIER-FIT'});assert.throws(()=>summarize({...s,activationAuthorized:true},captured,'2026-12-18',detail),{message:'SOURCE'});
 captured.delete(s.catalog.manifest.activities[0].id);assert.throws(()=>summarize(s,captured,'2026-12-18',detail),{message:'INVENTAIRE'});
});

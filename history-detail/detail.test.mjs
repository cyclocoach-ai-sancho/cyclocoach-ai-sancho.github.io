import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {describe} from '../migration/legacy/banc-r8c2-preuves/sources.mjs';
import {inspectPrimary} from './detail.mjs';
import {openPrimary} from './source.mjs';
const seed=await readBackup(await fixture()),s={seed:seed.seed,files:seed.collection.files,catalog:seed.collection.catalog};
test('real fixture: exact chosen primary from history JSON and independent FIT',async()=>{
 for(const a of s.catalog.manifest.activities){
  const b=await openPrimary(s,a),r=await inspectPrimary(b,a);
  assert.equal(r.source,a.primary.source);assert.equal(r.integrityVerified,true);assert.equal(r.declared.meanHeart,130);assert.equal(r.declared.meanCadence,90);assert.equal(r.clock.observed,100);assert.equal(r.activationAuthorized,false);assert.equal(r.records,101);
  assert.ok(!JSON.stringify(r).includes(a.id));assert.equal(r.declared.maxHeart,null);
 }
});
test('ZIP path finds exact source by hash; rejects unbound activity and wrong bytes',async()=>{
 const primary=s.catalog.manifest.activities.find(x=>x.primary.source==='cyclocoach');
 const a={...primary,primary:{source:'coros',id:primary.id},alternate:null,proof:'coros-only'};
 const collection={...s,catalog:{...s.catalog,manifest:{...s.catalog.manifest,activities:[a]}}};
 const bytes=await openPrimary(collection,a),r=await inspectPrimary(bytes,a);assert.equal(r.source,'coros');
 await assert.rejects(openPrimary(collection,{...a}));await assert.rejects(inspectPrimary(new Uint8Array(qualifiedFixture({start:1165500000})),a));
 bytes[20]^=1;await assert.rejects(inspectPrimary(bytes,a));
});
test('missing heart records not zero; declared-only clock refuses interval coverage',async()=>{
 const bytes=new Uint8Array(qualifiedFixture({events:false,edit:p=>({...p,hr:null,cad:0})}));
 const d=await describe(bytes),a={id:d.id,kind:d.kind,primary:{source:'coros',id:d.id},alternate:null,reviewKey:d.reviewKey};
 const p=await inspectPrimary(bytes,a);assert.equal(p.recordsWith.heart,0);assert.equal(p.recordsWith.cadence,p.records);assert.equal(p.clock.mode,'declared-only');assert.equal(p.clock.heart,0);assert.equal(p.clock.observed,0);
});
test('fractional chronometer is preserved, not certified exact',async()=>{
 const bytes=new Uint8Array(qualifiedFixture({elapsed:100,timer:99.6})),d=await describe(bytes),a={id:d.id,kind:d.kind,primary:{source:'coros',id:d.id},alternate:null,reviewKey:d.reviewKey};
 const p=await inspectPrimary(bytes,a);assert.equal(p.clock.timerMs,99600);assert.notEqual(p.clock.mode,'strict');assert.ok(p.clock.observed<=99.6);
});

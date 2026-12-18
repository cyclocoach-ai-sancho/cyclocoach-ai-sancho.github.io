import test from 'node:test';
import assert from 'node:assert/strict';
import {project,filterRows,parisMonth} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
const row=(id,kind,start,cm,primary='coros',alternate=null,proof=primary==='coros'?'coros-only':'legacy-only')=>({id,kind,primary:{source:primary,id},alternate,proof,reviewKey:JSON.stringify([start,100000,90000,cm,2,kind==='indoor'?5:0,kind])});
function cat(){return {manifest:{schema:'R8F-private-manifest-v1',activities:[row(a,'road',1165400000,1234500,'cyclocoach',{source:'coros',id:a},'binary'),row(b,'indoor',1165500000,null),row(c,'virtual',1165600000,0)],plan:{plannedActivityEntries:3,typeCounts:{road:1,indoor:1,virtual:1},paired:1,originalFilesRepresented:4}}}}
test('projection of real synthetic backup has exactly one row per primary',async()=>{
 const x=await readBackup(await fixture()),v=project(x.collection.catalog);assert.equal(v.rows.length,2);assert.equal(v.paired,1);assert.equal(v.represented,3);assert.equal(v.activationAuthorized,false);assert.ok(v.rows[0].startMs>v.rows[1].startMs);
});
test('preserves indoor unknown distance, valid zero and precise declared duration; no ids leaked',()=>{
 const x=cat(),before=JSON.stringify(x),v=project(x);assert.equal(JSON.stringify(x),before);assert.equal(v.rows[0].distanceCm,0);assert.equal(v.rows[1].distanceCm,null);assert.equal(v.rows[2].distanceCm,1234500);assert.equal(v.rows[2].timerMs,90000);assert.equal(v.rows[2].proof,'binary');assert.ok(!JSON.stringify(v).includes(a));assert.deepEqual(v.counts,{road:1,indoor:1,virtual:1});assert.equal(filterRows(v,{kind:'indoor'}).length,1);assert.equal(filterRows(v,{month:'2026-12'}).length,3);assert.equal(filterRows(v,{month:'2025-01'}).length,0);
});
test('rejects duplicate, invalid distance, overlap, and inventory mismatch',()=>{
 for(const mutate of [x=>x.manifest.activities[1].id=a,x=>x.manifest.activities[1].reviewKey=JSON.stringify([1165500000,100000,90000,-1,2,5,'indoor']),x=>x.manifest.activities[1].reviewKey=JSON.stringify([1165400000,100000,90000,null,2,5,'indoor']),x=>x.manifest.plan.originalFilesRepresented=3,x=>x.manifest.activities[0].proof='records']){
  const x=cat();mutate(x);assert.throws(()=>project(x));
 }
});
test('Paris month boundary uses the declared presentation zone',()=>assert.equal(parisMonth(Date.parse('2026-12-31T23:30:00Z')),'2027-01'));

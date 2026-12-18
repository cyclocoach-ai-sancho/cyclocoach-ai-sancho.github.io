import test from 'node:test';
import assert from 'node:assert/strict';
import {capture,normalize,periods,narrative} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../migration/legacy/banc-r9j-collection/reader.mjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),epoch=631065600000;
const start=s=>(Date.parse(s)-epoch)/1000;
const row=(id,kind,t,d)=>({id,kind,primary:{source:'coros',id},alternate:null,proof:'coros-only',reviewKey:JSON.stringify([t,90000,80000,d,2,kind==='indoor'?5:0,kind])});
function custom(){
 const activities=[row(a,'road',start('2025-12-31T23:30:00Z'),100000),row(b,'indoor',start('2026-03-02T09:00:00Z'),null),row(c,'road',start('2026-03-03T09:00:00Z'),0)];
 const cat={manifest:{schema:'R8F-private-manifest-v1',activities,plan:{plannedActivityEntries:3,typeCounts:{road:2,indoor:1,virtual:0},paired:0,originalFilesRepresented:3}}},rows=new Map();
 for(const x of activities){const [t]=JSON.parse(x.reviewKey);capture(rows,{id:x.id,source:'coros',kind:x.kind,start:t,timerMs:80000,ascent:x.id===a?0:x.id===b?undefined:42})}
 return {cat,rows};
}
test('real synthetic archive: one observation per primary and no duplicate alternate',async()=>{
 const {seed,collection}=await readBackup(await fixture()),rows=new Map();
 const raw=await inspectCollection(seed,collection.files,{onPrimary:r=>capture(rows,r)});
 const v=normalize(collection.catalog,rows);assert.equal(v.rows.length,raw.read.primary);assert.equal(v.rows.length,2);assert.equal(v.activationAuthorized,false);assert.ok(v.rows.every(r=>!('id' in r)));assert.ok(v.rows.every(r=>r.ascentMeters===null||Number.isInteger(r.ascentMeters)));
});
test('Paris calendar, empty intermediate month, explicit zero and unknown, boundary flags',()=>{
 const {cat,rows}=custom(),v=normalize(cat,rows),p=periods(v,{kind:'all',today:'2026-03'});
 assert.deepEqual(p.map(x=>x.key),['2026-01','2026-02','2026-03']);assert.equal(p[0].ascent.total,0);assert.equal(p[1].distance.total,null);assert.equal(p[1].count,0);assert.equal(p[2].distance.total,0);assert.equal(p[2].distance.known,1);assert.equal(p[2].ascent.known,1);assert.equal(p[2].ongoing,true);assert.equal(p[0].boundary,true);assert.ok(narrative(p[1],'all').includes('ne prouve pas'));
 const y=periods(v,{kind:'road',unit:'year',today:'2026-03'});assert.equal(y[0].count,2);assert.equal(y[0].distance.total,100000);assert.equal(y[0].ascent.total,42);assert.equal(y[0].timerMs,160000);assert.equal(y[0].types.indoor,0);
});
test('missing/mismatched primary rejected, invalid ascent not invented, duplicate refused',()=>{
 const {cat,rows}=custom();assert.throws(()=>capture(rows,{id:a,kind:'road',source:'coros',start:1,timerMs:1,ascent:0}));const r=rows.get(a);rows.set(a,{...r,timerMs:1});assert.throws(()=>normalize(cat,rows),{message:'RAPPROCHEMENT'});rows.delete(a);assert.throws(()=>normalize(cat,rows),{message:'INVENTAIRE'});
});

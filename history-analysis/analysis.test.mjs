import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {crc16} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {openPrimary} from '../history-detail/source.mjs';
import {pack,sha} from '../supplement/container.mjs';
import {token} from '../patch/delta-proof.mjs';
import {observed} from './observed.mjs';
import {energyFor,fitEnergy,validateVariant,inspectEnergy} from './energy.mjs';
const main=kcal=>({role:'primary',kcal}),alt=kcal=>({role:'catalogue-alternate',kcal}),extra=kcal=>({role:'supplement-alternate',kcal});
test('exact interval means, no extrapolation, no null as zero',()=>{
 const r=observed(new Uint8Array(qualifiedFixture({edit:p=>({...p,hr:p.i<50?130:null,cad:p.i<50?90:0})})),'road');
 assert.equal(r.heart.mean,130);assert.equal(r.heart.seconds,49);assert.equal(r.cadence.seconds,100);assert.equal(r.cadence.mean,44.55);assert.equal(r.positiveCadence.mean,90);assert.equal(r.positiveCadence.seconds,49);assert.ok(Math.abs(r.speed.mean-21.6)<1e-10);
});
test('missing clock produces no observed means, provisional timer is not certified',()=>{
 const a=observed(new Uint8Array(qualifiedFixture({events:false})),'road');assert.equal(a.heart.mean,null);assert.equal(a.heart.seconds,0);
 const b=observed(new Uint8Array(qualifiedFixture({timer:99.6})),'road');assert.notEqual(b.mode,'strict');assert.ok(b.observedSeconds<=99.6);
});
test('energy estimate, variants never summed, conflict suspended',()=>{
 assert.deepEqual(energyFor([main(704),alt(704),extra(704)],4084340),{status:'fit-estimate',sources:[main(704),alt(704),extra(704)],kcal:704,perHour:704*3600000/4084340});
 const conflict=energyFor([main(704),alt(701)],4084340);assert.equal(conflict.status,'conflict');assert.equal(conflict.kcal,null);assert.equal(conflict.perHour,null);
 assert.equal(energyFor([main(null),alt(704)],4084340).status,'unavailable');
 for(const v of [0,null,65535,-1])assert.equal(energyFor([main(v)],1000).kcal,null);
 assert.equal(energyFor([main(704)],0).perHour,null);
});
// A standard FIT session with the previously validated historical field 11.
function kcalFixture(cal){
 const b=[],put=(n,k)=>{for(let i=0;i<k;i++)b.push(n>>>(8*i)&255)};
 function msg(id,type,fields){b.push(64+id,0,0,type,0,fields.length);for(const [f,k] of fields)b.push(f,k,k===4?134:k===2?132:2);b.push(id);for(const [,k,v] of fields)put(v,k)}
 msg(0,20,[[253,4,900000000],[3,1,123]]);msg(1,18,[[2,4,900000000],[5,1,2],[6,1,7],[7,4,2000000],[8,4,1800000],[9,4,1000000],[11,2,cal]]);
 const bytes=new Uint8Array(12+b.length+2),v=new DataView(bytes.buffer);bytes.set([12,32,0,0,0,0,0,0,46,70,73,84]);v.setUint32(4,b.length,true);bytes.set(b,12);v.setUint16(12+b.length,crc16(bytes.subarray(0,-2)),true);return bytes
}
test('session energy field is read, invalid sentinel stays absent, CRC refusal',()=>{
 assert.equal(fitEnergy(kcalFixture(360)),360);assert.equal(fitEnergy(kcalFixture(65535)),null);const b=kcalFixture(360);b[20]^=1;assert.throws(()=>fitEnergy(b));
});
test('supplement variant re-proved against source token and exact raw references',async()=>{
 const x=await readBackup(await fixture()),s={seed:x.seed,files:x.collection.files,catalog:x.collection.catalog},a=s.catalog.manifest.activities.find(a=>a.primary.source==='coros');
 const p=await openPrimary(s,a),u=p.slice(),v=new DataView(u.buffer);v.setUint16(2,2101,true);v.setUint16(12,crc16(u.subarray(0,12)),true);v.setUint16(u.length-2,crc16(u.subarray(0,-2)),true);
 const id=await sha(u),source=await token(s.catalog),meta={source,alternate:{id,primary:a.id,match:a.id},exact:[s.catalog.manifest.activities[0].id]},parts=[{kind:'alternate-fit',key:id,blob:new Blob([u])}];
 const variant=await validateVariant(s,await pack(meta,parts));assert.equal(variant.primary,a.id);
 const e=await inspectEnergy(s,a,p,variant);assert.equal(e.sources.length,2);assert.equal(e.status,'unavailable');
 await assert.rejects(validateVariant(s,await pack({...meta,source:{...source,proof:'a'.repeat(64)}},parts)));
});

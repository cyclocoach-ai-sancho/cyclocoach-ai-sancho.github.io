import test from 'node:test';import assert from 'node:assert/strict';
import {encodeRecord,decodeRecord} from './record-v3.mjs';
import {encodeRecord as encodeV2,decodeRecord as decodeV2} from './record-v2.mjs';
import {encodeRecord as encodeV1,decodeRecord as decodeV1} from './record-v1.mjs';
import {DATABASES,LOCAL_KEYS,STAGING,MAP_DB,classifyNames,inspectOrigin} from './inventory-v3.mjs';
import {STAGING as STAGING_V1} from './inventory-v1.mjs';
import {STAGING as STAGING_V2} from './inventory-v2.mjs';
import {validateManifest,SNAPSHOT_SCHEMA} from './snapshot-v3.mjs';
import {validateManifest as manifestV2,SNAPSHOT_SCHEMA as schemaV2} from './snapshot-v2.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
async function unpack(b){const h=new DataView(await b.slice(8,12).arrayBuffer()),n=h.getUint32(0,true);return {meta:JSON.parse(await b.slice(12,12+n).text()),offset:12+n}}
test('V3 compact ASCII map-like text above 16 MiB, preserves V2 reader',async()=>{
 const raw='{"nodes":['+'[1,2],'.repeat(3*1024*1024)+']}';
 const v3=encodeRecord(raw),v2=encodeV2(raw);
 assert.equal((await unpack(v3)).meta[0],'utf8');assert.ok(v3.size<v2.size*.501);assert.equal(await decodeRecord(v3),raw);assert.equal(await decodeV2(v2),raw);
 await assertExactBlob(v3,encodeRecord(await decodeRecord(v3)));
 await assert.rejects(decodeV2(v3));await assert.rejects(decodeRecord(v2));
 assert.equal(await decodeV1(encodeV1('archive V1')),'archive V1');
});
test('V3 exact UTF-16 fallback for lone surrogates and dense Unicode',async()=>{
 for(const raw of ['x'.repeat(66000)+'\ud800','\udc00'+'x'.repeat(66000),'漢'.repeat(66000)]){
  const b=encodeRecord(raw);assert.equal((await unpack(b)).meta[0],'utf16');assert.equal(b.size,encodeV2(raw).size);assert.equal(await decodeRecord(b),raw);await assertExactBlob(b,encodeRecord(await decodeRecord(b)));
 }
});
test('V3 UTF-8 preserves BOM, surrogate pairs and multibyte decoder boundaries',async()=>{
 for(const raw of ['\ufeff'+'a'.repeat(65531)+'😀é'+'z'.repeat(90000),'x'.repeat(32767)+'😀'+'z'.repeat(70000),'x'.repeat(65535)+'é😀'+'z'.repeat(100)]){
  const b=encodeRecord(raw);assert.equal((await unpack(b)).meta[0],'utf8');assert.equal(await decodeRecord(b),raw);await assertExactBlob(b,encodeRecord(await decodeRecord(b)));
 }
});
test('V3 rejects invalid UTF-8, malformed length and trailing bytes; binary types unchanged',async()=>{
 const b=encodeRecord('x'.repeat(66000)),{offset}=await unpack(b);
 await assert.rejects(decodeRecord(new Blob([b.slice(0,offset),new Uint8Array([0xff]),b.slice(offset+1)])));
 await assert.rejects(decodeRecord(b.slice(0,b.size-1)));await assert.rejects(decodeRecord(new Blob([b,'x'])));
 const value={large:'a'.repeat(66000),data:new Uint8Array([0,255]),blob:new Blob(['<gpx/>']),local:'\ud800'};const out=await decodeRecord(encodeRecord(value));assert.equal(out.large,value.large);assert.equal(out.local,value.local);assert.deepEqual([...out.data],[0,255]);assert.equal(await out.blob.text(),'<gpx/>');
});
test('V3 source inventory excludes V1/V2/V3 staging without accepting duplicate names',async()=>{
 const names=[STAGING_V1,STAGING_V2,STAGING,MAP_DB,MAP_DB+'-fixture-test','cyclocoach-unknown'].map(name=>({name,version:1}));
 const r=classifyNames(names,[]);assert.equal(r.databases.length,31);assert.equal(r.databases.filter(d=>d.version!==null).length,1);assert.equal(r.excludedFixtureCount,1);assert.deepEqual(r.unknownDatabases,['cyclocoach-unknown']);
 assert.throws(()=>classifyNames([...names,names[2]],[]),/INVENTAIRE/);await assert.rejects(inspectOrigin(),/CONSENTEMENT/);
 const m={schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0};
 assert.equal(validateManifest(m).schema,SNAPSHOT_SCHEMA);assert.equal(manifestV2({...m,schema:schemaV2}).schema,schemaV2);assert.throws(()=>manifestV2(m),/MANIFESTE/);assert.throws(()=>validateManifest({...m,schema:schemaV2}),/MANIFESTE/);
});

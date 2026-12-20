import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makePackage,verifyPackage,verifySession} from './package-r29-v1.mjs';
import {cacheName,resources} from './v6/manifest.mjs';
import {cacheName as old} from './v5/manifest.mjs';
import {collect,content} from './v6/generate-manifest.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}]]),edges:[{from:1,to:2,wayId:1,elevationGain:null}],routingAuthorized:false,routeGuidanceActive:false};
const item={type:'trace',segments:[Array.from({length:41},(_,i)=>({lat:48+.03*i/40,lon:2,ele:null}))]};
const map={status:'VERIFIED',view:{knownArchive:true,directedEdges:1},graph};
test('R29 package binds new revision, rejects old revision, preserves original R28 scope',async()=>{
 const x=await makePackage({item,source:'generated',cacheRevision:cacheName,mapDigest:KNOWN_ARCHIVE});assert.equal(x.meta.schema,'CCAI-R29-prepared-v1');await assert.rejects(verifyPackage(x,old));await assert.rejects(makePackage({item,source:'generated',cacheRevision:old,mapDigest:KNOWN_ARCHIVE}));const r=await verifySession(x,cacheName,map);assert.equal(r.activationAuthorized,false);assert.equal(r.navigationAuthorized,false);
});
test('exact manifest closure includes new field/evidence, package and separate stores',async()=>{
 const r=await collect();assert.deepEqual(r,resources);assert.equal(await readFile(new URL('./v6/manifest.mjs',import.meta.url),'utf8'),content(r));assert.notEqual(cacheName,old);for(const n of ['/v6/index.html','/passive-evidence-v2.mjs','/passive-storage-v2.mjs','/field-protocol-v2.mjs','/package-r29-v1.mjs','/storage-r29-v1.mjs'])assert.ok(r.some(x=>x.path.endsWith(n)),n);
});

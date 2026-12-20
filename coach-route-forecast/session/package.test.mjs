import test from 'node:test';
import assert from 'node:assert/strict';
import {makePackage,verifyPackage,verifySession,normalize} from './package.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
import {cacheName,resources} from './manifest.mjs';
import {collect,content} from './generate-manifest.mjs';
import {readFile} from 'node:fs/promises';
const p=(lat,lon)=>({lat,lon,ele:null});
const graph={nodes:new Map([[1,p(48,2)],[2,p(48.03,2)],[3,p(48.03,2.03)],[4,p(48,2.03)]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
const line=(a,b)=>Array.from({length:41},(_,i)=>p(a.lat+(b.lat-a.lat)*i/40,a.lon+(b.lon-a.lon)*i/40));
const open={type:'trace',segments:[line(graph.nodes.get(1),graph.nodes.get(2))]};
const closed={type:'trace',segments:[[...line(graph.nodes.get(1),graph.nodes.get(2)),...line(graph.nodes.get(2),graph.nodes.get(3)).slice(1),...line(graph.nodes.get(3),graph.nodes.get(4)).slice(1),...line(graph.nodes.get(4),graph.nodes.get(1)).slice(1)]]};
const map={status:'VERIFIED',view:{knownArchive:true,directedEdges:4},graph};
const make=item=>makePackage({item,source:'generated',cacheRevision:cacheName,mapDigest:KNOWN_ARCHIVE});
test('route package is immutable bound to trace, map and version, open and closed retained',async()=>{for(const t of [open,closed]){const before=JSON.stringify(t),x=await make(t),v=await verifySession(x,cacheName,map);assert.equal(JSON.stringify(t),before);assert.equal(v.closed,t===closed);assert.equal(v.road.continuous,true);assert.equal(v.navigationAuthorized,false);assert.equal(v.cadenceTarget,null);assert.equal((await make(t)).id,x.id)}});
test('reject trace, map, revision alteration and no correspondence',async()=>{const x=await make(open);await assert.rejects(verifyPackage(x,cacheName.slice(0,-1)+(cacheName.endsWith('f')?'0':'f')));const b=structuredClone(x);b.trace.segments[0][3].lat+=.00001;await assert.rejects(verifyPackage(b,cacheName));await assert.rejects(verifySession(x,cacheName,{status:'ABSENT'}));await assert.rejects(verifySession(x,cacheName,{...map,view:{knownArchive:false,directedEdges:4}}));const reverse=await make({type:'trace',segments:[open.segments[0].slice().reverse()]});await assert.rejects(verifySession(reverse,cacheName,map));});
test('gaps, disconnected segments and extra GPX route instructions refused',()=>{assert.throws(()=>normalize({type:'itineraire',segments:open.segments}));assert.throws(()=>normalize({type:'trace',segments:[...open.segments,...open.segments]}));assert.throws(()=>normalize({type:'trace',segments:[[p(48,2),p(48.03,2)]]}))});
test('exact manifest closure for offline session, no self-referential manifest import',async()=>{const r=await collect();assert.deepEqual(r,resources);assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(r));assert.ok(r.some(x=>x.path==='coach-map-storage/storage.mjs'));assert.ok(!r.some(x=>x.path.endsWith('/manifest.mjs')));assert.ok(r.some(x=>x.path.endsWith('session/index.html')))});

test('A3 isolated manifest exact, older scope untouched, proof endpoint never fetched from server',async()=>{const {collect,content}=await import('./v3/generate-manifest.mjs'),{resources,cacheName:next}=await import('./v3/manifest.mjs');assert.notEqual(next,cacheName);assert.deepEqual(await collect(),resources);assert.equal(await readFile(new URL('./v3/manifest.mjs',import.meta.url),'utf8'),content(resources));assert.ok(resources.some(x=>x.path.endsWith('/v3/index.html')));assert.ok(!resources.some(x=>x.path.endsWith('proof.json')))});

test('R28B1 versioned cache closure includes observer and replay, preserves A3 cache',async()=>{const {collect,content}=await import('./v4/generate-manifest.mjs'),{resources,cacheName:next}=await import('./v4/manifest.mjs'),{cacheName:previous}=await import('./v3/manifest.mjs');assert.notEqual(next,previous);assert.deepEqual(await collect(),resources);assert.equal(await readFile(new URL('./v4/manifest.mjs',import.meta.url),'utf8'),content(resources));for(const suffix of ['/v4/index.html','/navigation-observation-v1.mjs','/replay-v1.mjs'])assert.ok(resources.some(x=>x.path.endsWith(suffix)));assert.ok(!resources.some(x=>x.path.endsWith('proof.json')))});

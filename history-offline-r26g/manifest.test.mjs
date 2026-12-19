import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {collect,content} from './generate-manifest.mjs';
import {cacheName,resources} from './manifest.mjs';
test('exact manifest covers complete static and literal dynamic graph with current digests',async()=>{
 assert.deepEqual(resources,await collect());assert.equal(resources.length,78);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(resources));
 assert.ok(resources.some(x=>x.path==='supplement/history-reader-q-r25a.mjs'));
 assert.ok(resources.some(x=>x.path==='progressive-comparisons/view.mjs'));
 assert.ok(resources.some(x=>x.path==='recovery-input/storage.mjs'));
 assert.ok(resources.every(x=>/^[a-f0-9]{64}$/.test(x.sha256)&&/\.(html|mjs)$/.test(x.path)));
 assert.equal(new Set(resources.map(x=>x.path)).size,resources.length);
});
test('modified dependency changes digest and version; missing dependency fails generation',async()=>{
 const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root));
 const modified=await collect(async p=>p==='history-progress/render.mjs'?Buffer.concat([await read(p),Buffer.from('\n// test mutation')]):read(p));
 assert.notEqual(content(modified),content(resources));assert.ok(!content(modified).includes(JSON.stringify(cacheName)));
 await assert.rejects(collect(p=>p==='history-progress/render.mjs'?Promise.reject(Error('absent')):read(p)),/absent/);
});

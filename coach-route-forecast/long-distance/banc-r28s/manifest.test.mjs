import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,content} from './generate-manifest.mjs';
import {resources,cacheName} from './manifest.mjs';
import {readFile} from 'node:fs/promises';
test('exact independent R28S manifest includes UI, service worker, all transitive modules',async()=>{
 assert.deepEqual(resources,await collect());assert.ok(resources.some(r=>r.path.endsWith('/banc-r28s/sw.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/storage-resume-v1.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/backup-v1.mjs')));assert.ok(resources.some(r=>r.path==='supplement/container.mjs'));assert.match(cacheName,/^cyclocoach-long-r28s-v1-/);assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(resources));
});

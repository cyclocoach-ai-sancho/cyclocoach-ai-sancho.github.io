import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,content} from './generate-manifest.mjs';
import {resources,cacheName} from './manifest.mjs';
import {readFile} from 'node:fs/promises';
test('exact independent R29B1 manifest includes UI, service worker, all transitive modules',async()=>{
 assert.deepEqual(resources,await collect());assert.ok(resources.some(r=>r.path.endsWith('/banc-r29b1/sw.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/storage-resume-v1.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/verified-seal-v1.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/journey-backup-verified-v1.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/backup-v1.mjs')));assert.ok(resources.some(r=>r.path==='supplement/container.mjs'));assert.ok(resources.some(r=>r.path.endsWith('/volume-spool-v1.mjs')));assert.ok(resources.some(r=>r.path.endsWith('/journey-backup-volumes-v1.mjs')));assert.match(cacheName,/^cyclocoach-long-r29b1-v1-/);assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(resources));
});

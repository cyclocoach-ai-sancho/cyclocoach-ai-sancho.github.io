import test from 'node:test';import assert from 'node:assert/strict';
import {collect,content} from './generate-manifest.mjs';
import {resources,cacheName} from './manifest.mjs';
import {readFile} from 'node:fs/promises';
test('exact independent R31G manifest includes each origin backup format and verification chain',async()=>{
 assert.deepEqual(resources,await collect());assert.match(cacheName,/^cyclocoach-origin-r31g-v1-/);
 for(const p of ['origin-backup/banc-r31g/index.html','origin-backup/banc-r31g/ui.mjs','origin-backup/banc-r31g/sw.mjs','origin-backup/picker-intake-v1.mjs','origin-backup/selected-restore-v1.mjs','origin-backup/staging-v1.mjs','origin-backup/staging-v2.mjs','origin-backup/staging-v3.mjs','origin-backup/recovery-v1.mjs','origin-backup/recovery-v2.mjs','origin-backup/recovery-v3.mjs','origin-backup/snapshot-v1.mjs','origin-backup/snapshot-v2.mjs','origin-backup/snapshot-v3.mjs','coach-route-forecast/long-distance/volume-spool-v1.mjs','supplement/container.mjs'])assert.ok(resources.some(r=>r.path===p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(resources));
});

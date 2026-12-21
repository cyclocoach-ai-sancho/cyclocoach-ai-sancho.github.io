import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
test('exact offline closure includes V6, synthetic namespace and read-only physical observations without production writer',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['native-activity/r32ae/dry-scope.mjs','native-activity/r32ae/dry-namespace.mjs','native-activity/r32ae/dry-check.mjs','native-activity/r32ae/dry-fixtures.mjs','native-activity/r32t/browser-observations.mjs','origin-backup/snapshot-v6.mjs','origin-backup/selected-restore-v6.mjs','origin-backup/saved-copy-v6.mjs','origin-backup/staging-v6.mjs'])assert.ok(paths.includes(p),p);
 for(const p of ['native-activity/r32ad/device-context-bank.mjs','native-activity/r32u/device-store-bank.mjs','native-activity/r32u/device-recorder-bank.mjs','native-activity/r32x/device-report-bank.mjs'])assert.ok(!paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
});

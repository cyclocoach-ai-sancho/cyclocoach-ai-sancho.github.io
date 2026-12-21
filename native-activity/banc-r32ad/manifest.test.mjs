import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
test('exact offline closure includes actual GPS/recorder, device bank, V6 export, verification, isolated restoration, and startup gate',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['native-activity/banc-r32ad/index.html','native-activity/banc-r32ad/ui.mjs','native-activity/banc-r32ad/sw.mjs','native-activity/r32t/browser-observations.mjs','native-activity/r32u/device-store-bank.mjs','native-activity/r32u/device-recorder-bank.mjs','native-activity/r32u/bank-scope.mjs','origin-backup/snapshot-v6.mjs','origin-backup/saved-copy-v6.mjs','origin-backup/selected-restore-v6.mjs','origin-backup/staging-v6.mjs','startup/recovery-source-v6.mjs','startup/recovery-gate-v1.mjs','native-activity/r32x/device-report-bank.mjs','native-activity/r32ad/device-context-bank.mjs','native-activity/r32ad/comparison.mjs','origin-backup/route-context-validation-v1.mjs','native-activity/r32w/report.mjs','native-activity/r32w/fit-reconciliation.mjs','origin-backup/picker-intake-v1.mjs','origin-backup/backup-budget-v1.mjs','native-activity/banc-r32y/report-view.mjs'])assert.ok(paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
});
test('verification retry clears previous REVIEW before awaiting cache or lease',async()=>{
 const ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8'),section=ui.slice(ui.indexOf('async function checkFiles(signal)'),ui.indexOf('function hide()'));
 assert.ok(section.indexOf("display(restoreMode?'RESTAURATION-EN-COURS':'VERIFICATION-EN-COURS'")<section.indexOf('await cacheProof(signal)'));
 assert.ok(section.indexOf('clearSecret()')<section.indexOf('await cacheProof(signal)'));
});
test('menu captures chosen operation and removes stale refusal before any asynchronous check',async()=>{
 const ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8'),section=ui.slice(ui.indexOf('async function choose(signal)'),ui.indexOf('async function prepareRide'));
 assert.ok(section.indexOf("const mode=$('mode').value")<section.indexOf('await cacheProof(signal)'));
 assert.ok(section.indexOf("display('OPERATION-EN-COURS'")<section.indexOf('await cacheProof(signal)'));
});
test('cache proof uses controlling worker local MessageChannel rather than uncached manifest import or fetch',async()=>{
 const ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8'),sw=await readFile(new URL('./sw.mjs',import.meta.url),'utf8'),section=ui.slice(ui.indexOf('async function cacheProof'),ui.indexOf('async function boot'));
 assert.match(section,/postMessage\(\{type:'R32AD-PROOF'/);assert.doesNotMatch(section,/await fetch/);assert.doesNotMatch(ui,/from '\.\/cache\.mjs'/);assert.match(sw,/R32AD-PROOF/);
});

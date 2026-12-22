import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
test('exact offline closure includes actual GPS/recorder, device bank, separate field export, verification, isolated restoration, and startup gate',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['native-activity/banc-r32aj/index.html','native-activity/banc-r32aj/ui.mjs','native-activity/banc-r32aj/sw.mjs','native-activity/r32t/browser-observations.mjs','native-activity/r32aj/device-store-bank.mjs','native-activity/r32aj/device-recorder-bank.mjs','native-activity/r32aj/field-scope.mjs','origin-backup/snapshot-v6.mjs','native-activity/r32aj/field-archive.mjs','native-activity/r32aj/field-namespace.mjs','native-activity/r32aj/field-scope.mjs','startup/recovery-source-v6.mjs','startup/recovery-gate-v1.mjs','native-activity/r32aj/device-report-bank.mjs','native-activity/r32aj/device-context-bank.mjs','native-activity/r32ad/comparison.mjs','origin-backup/route-context-validation-v1.mjs','native-activity/r32w/report.mjs','native-activity/r32w/fit-reconciliation.mjs','origin-backup/picker-intake-v1.mjs','origin-backup/backup-budget-v1.mjs','native-activity/banc-r32y/report-view.mjs'])assert.ok(paths.includes(p),p);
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
 assert.match(section,/postMessage\(\{type:'R32AJ-PROOF'/);assert.doesNotMatch(section,/await fetch/);assert.doesNotMatch(ui,/from '\.\/cache\.mjs'/);assert.match(sw,/R32AJ-PROOF/);
});

test('field UI maps native and route/report writers and file reception, never calls ordinary archive writer',async()=>{
 const ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 assert.match(ui,/createRouteContextDeviceBank\(\{explicit:true,idb\}\)/);
 assert.match(ui,/createCoachReportDeviceBank\(\{nativeStore,explicit:true,idb\}\)/);
 assert.match(ui,/createEncryptedIntake\(\{explicit:true,storage:archiveDomain==='field'\?field\(\).storage:navigator.storage\}\)/);
 assert.match(ui,/fieldArchive\(\).exportArchive/);
 assert.match(ui,/fieldArchive\(\).restoreCopy/);
 assert.doesNotMatch(ui,/exportWithReceipt|restoreSelectedOriginVolumes/);assert.match(ui,/ordinaryArchive\(\).exportOrdinary/);assert.match(ui,/FIELD_SEPARATE_CONFIRMATION/);
 assert.match(ui,/assertFieldScope\(\)/);
});

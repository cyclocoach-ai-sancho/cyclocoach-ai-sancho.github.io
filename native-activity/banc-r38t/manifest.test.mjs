import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
test('exact offline closure includes actual GPS/recorder, device bank, separate field export, verification, isolated restoration, and startup gate',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['native-activity/banc-r38t/index.html','native-activity/banc-r38t/ui.mjs','native-activity/banc-r38t/sw.mjs','native-activity/r32an/browser-observations.mjs','native-activity/r38t-guard/device-store-bank.mjs','native-activity/r38t-guard/device-recorder-bank.mjs','native-activity/r38t-guard/field-scope.mjs','origin-backup/snapshot-v6.mjs','native-activity/r38t-guard/field-archive.mjs','native-activity/r38t-guard/field-namespace.mjs','native-activity/r38t-guard/field-scope.mjs','startup/recovery-source-v6.mjs','startup/recovery-gate-v1.mjs','native-activity/r38t-guard/device-report-bank.mjs','native-activity/r38t-guard/device-context-bank.mjs','native-activity/r32ad/comparison.mjs','origin-backup/route-context-validation-v1.mjs','native-activity/r32w/report.mjs','native-activity/r32w/fit-reconciliation.mjs','origin-backup/picker-intake-v1.mjs','origin-backup/backup-budget-v1.mjs','native-activity/banc-r32y/report-view.mjs'])assert.ok(paths.includes(p),p);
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
 assert.match(section,/postMessage\(\{type:'R38T-PROOF'/);assert.doesNotMatch(section,/await fetch/);assert.doesNotMatch(ui,/from '\.\/cache\.mjs'/);assert.match(sw,/R38T-PROOF/);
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

test('passive observation and read-only review are in cache; sink runs after durable ack',async()=>{
 const paths=(await collect()).map(x=>x.path);
 for(const p of ['native-activity/r32an/passive-observer.mjs','native-activity/r32an/prepared-match.mjs','native-activity/r32ak/read-only-review.mjs','coach-route-forecast/session/r32n/navigation-observation.mjs','coach-route-forecast/session/r32o/altitude-profile.mjs','coach-route-forecast/session/r32l/camera.mjs'])assert.ok(paths.includes(p),p);
 const writer=await readFile(new URL('../r32an/device-recorder-bank.mjs',import.meta.url),'utf8'),ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 assert.match(writer,/verifiedWrite===true[^\n]+accept\(v.header\);for\(const event of events\)observe/);
 assert.equal((ui.match(/createBrowserObservations\(/g)||[]).length,1);assert.doesNotMatch(ui,/watchPosition\(|requestDevice\(/);
 assert.match(ui,/reviewRecordedFieldNavigation\(routeBank,currentId/);
});

test('screen, wake lock and secure local sound share the durable sink and exact cache',async()=>{
 const paths=(await collect()).map(x=>x.path);
 for(const p of ['native-activity/r32an/ride-experience.mjs','native-activity/r32an/wake-control.mjs','native-activity/r32an/audio-guide.mjs','coach-route-forecast/session/r32m/hydration.mjs','coach-route-forecast/session/r32m/private-voice.mjs'])assert.ok(paths.includes(p),p);
 const ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');assert.equal((ui.match(/createBrowserObservations\(/g)||[]).length,1);assert.match(ui,/experience\.accept\(\.\.\.args\)/);assert.match(ui,/loadApprovedDirections/);assert.doesNotMatch(ui,/speechSynthesis|requestDevice\(|watchPosition\(/);
});

import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
test('exact local cache includes real GPX, binary MNT, R29A5 original and R32Y report read-only dependencies',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['native-activity/banc-r32aa/index.html','native-activity/banc-r32aa/ui.mjs','native-activity/banc-r32aa/intake.mjs','native-activity/banc-r32aa/profile-view.mjs','coach-route-forecast/route-use-v4/four-configurations.mjs','coach-route-forecast/route-use-v4/geotiff.mjs','coach-route-forecast/session/storage-r29-multi-v1.mjs','startup/recovery-source-v5.mjs','native-activity/banc-r32y/report-view.mjs','native-activity/r32x/device-report-bank.mjs'])assert.ok(paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));assert.ok(!paths.some(x=>x.includes('fixture')))
});
test('no UI report/GPX writer, no navigation and immediate selected file read before cache proof',async()=>{
 const ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');assert.doesNotMatch(ui,/bank\.save\(|store\.start\(|store\.append\(|store\.finish\(|requestDevice\(|watchPosition\(|fetch\(/);assert.match(ui,/reading=captureFiles\(files,options\)/);const s=ui.slice(ui.indexOf('function inputCapture'),ui.indexOf('function showPlan'));assert.ok(s.indexOf('reading=captureFiles')<s.indexOf('void run('))
});

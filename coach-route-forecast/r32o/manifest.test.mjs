import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
test('exact cache closure includes source, passive evidence, real BLE readers, screen, report storage and worker',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['coach-route-forecast/r32o/index.html','coach-route-forecast/r32o/app.mjs','coach-route-forecast/r32o/sw.mjs','coach-route-forecast/session/r32j/source.mjs','coach-route-forecast/session/r32o/report-storage.mjs','coach-route-forecast/session/r32o/route-screen.mjs','coach-route-forecast/session/r32o/altitude-panel.mjs','coach-route-forecast/session/r32o/altitude-profile.mjs','coach-route-forecast/session/r32n/junction-audit.mjs','coach-route-forecast/session/r32m/hydration.mjs','coach-route-forecast/session/r32m/private-voice.mjs','coach-route-forecast/session/r32m/guide.mjs','supplement/voice/core.mjs','coach-route-forecast/session/field-legacy/h6g3g6c861-v4f-readers.mjs'])assert.ok(paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
});

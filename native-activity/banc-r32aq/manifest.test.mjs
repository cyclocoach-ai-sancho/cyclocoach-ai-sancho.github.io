import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
import {assertReviewEntry,PATH,ORIGIN} from '../r32aq/entry.mjs';
test('exact new offline scope includes R32AO/AP, inventory and immediate file intake; no field writer',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['native-activity/r32aq/archive-inventory.mjs','native-activity/r32aq/entry.mjs','native-activity/r32ap/archive-evidence-review.mjs','native-activity/r32ao/evidence-review.mjs','origin-backup/picker-intake-v1.mjs','origin-backup/snapshot-v6.mjs','coach-route-forecast/long-distance/volume-spool-v1.mjs','native-activity/banc-r32aq/index.html','native-activity/banc-r32aq/sw.mjs'])assert.ok(paths.includes(p),p);
 assert.ok(!paths.some(p=>/device-(store|context|recorder|report)-bank\.mjs$/.test(p)));assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
});
test('exact entry rejects noncanonical path, parameters, hash, frames, insecure and other origins',()=>{
 const u=new URL(PATH,ORIGIN);assert.doesNotThrow(()=>assertReviewEntry(u,true,true));assert.doesNotThrow(()=>assertReviewEntry(new URL(PATH,'http://127.0.0.1:8123'),true,true));
 for(const [url,secure,top] of [[u,false,true],[u,true,false],[new URL(PATH+'?x=1',ORIGIN),true,true],[new URL(PATH+'#x',ORIGIN),true,true],[new URL(PATH,'https://example.invalid'),true,true],[new URL('/native-activity/banc-r32an/index.html',ORIGIN),true,true]])assert.throws(()=>assertReviewEntry(url,secure,top),/BANC-R32AQ/);
});
test('password cleared before awaits, encrypted picker intake immediate, receipt pins chosen activity reread, no raw journal writer',async()=>{
 const s=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 for(const name of ['reviewSelection','reviewChosen']){const part=s.slice(s.indexOf('async function '+name),s.indexOf('async function '+name)+1200);assert.ok(part.indexOf('clearSecret()')<part.indexOf('await cacheProof(signal)'))}
 const picker=s.slice(s.indexOf("$('files').onchange"),s.indexOf('const inputs='));assert.match(picker,/await intake.add/);assert.doesNotMatch(picker,/await cacheProof/);
 assert.match(s,/activityId:id,receipt/);assert.match(s,/await closeIntake\(\);check\(signal\)/);assert.doesNotMatch(s,/indexedDB\.open|\.restoreCopy\(|\.start\(\{at/);
});

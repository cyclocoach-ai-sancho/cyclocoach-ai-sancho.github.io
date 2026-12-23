import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resources} from './manifest.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
test('host uses the existing single sample and durable START, checks optional consent while stationary',async()=>{
 const ui=await read('./ui.mjs'),html=await read('./index.html');
 assert.match(ui,/if\(\$\('motionConsent'\)\.checked\)motion\?\.arm\(\{explicitConsent:true,fixedMountDeclared:true,atRest:true\}\)/);
 assert.match(ui,/await recorder\[method\]\(arg\);[\s\S]*?if\(method==='start'&&st.state==='RECORDING'\)await motion\?\.start\(st,\{atRest:true\}\)/);
 assert.match(ui,/speedDisplay\(sample\)\.text/);
 assert.equal((ui.match(/createBrowserObservations\(/g)||[]).length,1);assert.equal((ui.match(/createNativeRecorderDeviceBank\(/g)||[]).length,1);
 assert.match(html,/id="motionConsent" type="checkbox"/);assert.doesNotMatch(html,/id="motionConsent"[^>]+checked/);
 assert.match(html,/id="speed"/);assert.match(html,/id="motionOption" disabled/);
 assert.match(ui,/motion\?\.observeOwner\(st\)/);assert.match(ui,/pagehide',\(\)=>\{motion\?\.discard\(\)/);
});
test('motion stays memory-only; explicit STOP export choice, no network/production writer, cache closure exact',async()=>{
 const ui=await read('./ui.mjs'),sidecar=await read('../r38v/field-observation.mjs');
 assert.match(ui,/motion\?\.seal\(st,\{atRest:true\}\)/);assert.match(ui,/next==='motion'\)\{\s+const r=motion\?\.exportReport\(\{atRest:true,explicit:true,id:currentId\}\)/);
 assert.match(ui,/motionOption'\)\.disabled=!\(motion\?\.status\(\)\.availableForExport&&motion\.status\(\)\.activityId===currentId\)/);
 assert.doesNotMatch(sidecar,/\b(?:fetch|watchPosition|requestDevice|indexedDB|localStorage|sendBeacon)\s*\(/);
 assert.ok(resources.some(r=>r.path==='native-activity/r38v/field-observation.mjs'));assert.ok(resources.some(r=>r.path==='coach-altitude-evidence/r38/ride-motion-observation.mjs'));
});

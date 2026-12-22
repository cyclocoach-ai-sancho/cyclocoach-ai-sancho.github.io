import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
import {assertSourceEntry,PATH,ORIGIN} from './entry.mjs';
test('R33F independent immutable scope and exact dependencies',async()=>{
 const entries=await collect();const paths=entries.map(x=>x.path);
 for(const p of ['supplement/migration-v6-r33e.mjs','origin-backup/picker-intake-v1.mjs','origin-backup/saved-copy-v6.mjs','native-activity/banc-r33f/index.html','native-activity/banc-r33f/sw.mjs'])assert.ok(paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
 assert.ok(!paths.some(p=>/banc-r32an|banc-r32aq/.test(p)));
});
test('entry rejects other origins, paths, frames, parameters and insecure contexts',()=>{
 const u=new URL(PATH,ORIGIN);assert.doesNotThrow(()=>assertSourceEntry(u,true,true));assert.doesNotThrow(()=>assertSourceEntry(new URL(PATH,'http://127.0.0.1:8123'),true,true));
 for(const [url,secure,top] of [[u,false,true],[u,true,false],[new URL(PATH+'?x=1',ORIGIN),true,true],[new URL(PATH+'#x',ORIGIN),true,true],[new URL(PATH,'https://example.invalid'),true,true],[new URL('/native-activity/banc-r32an/index.html',ORIGIN),true,true]])assert.throws(()=>assertSourceEntry(url,secure,top),/BANC-R33F/);
});
test('source screen exposes only receipt generation, clears secret first, never reports external storage',async()=>{
 const s=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(s,/restoreMigrationCopy|verifyMigrationTarget|rereadMigrationCopy|indexedDB\.open|localStorage\.setItem|\.deleteDatabase/);
 const verify=s.slice(s.indexOf('async function verifySelection'),s.indexOf('async function downloadReceipt'));
 assert.ok(verify.indexOf('clearSecret()')<verify.indexOf('await cacheProof(signal)'));
 assert.ok(verify.indexOf('await closeIntake()')<verify.indexOf("display('SAUVEGARDE-RELUE'"));
 assert.match(verify,/externalStorageVerified===false/);
 const picker=s.slice(s.indexOf("$('files').onchange"),s.indexOf('async function verifySelection'));
 assert.match(picker,/await intake.add/);assert.doesNotMatch(picker,/await cacheProof/);
});

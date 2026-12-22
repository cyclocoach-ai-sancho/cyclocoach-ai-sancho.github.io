import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {collect,content} from './generate-manifest.mjs';
import {resources,cacheName} from './manifest.mjs';
import {assertMigrationEntry,PATH,ORIGIN} from './entry.mjs';
test('R33F exact immutable migration cache, no operational admission or field bank',async()=>{
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(await collect()));
 assert.match(cacheName,/^cyclocoach-migration-r33f-v1-[a-f0-9]{16}$/);
 const paths=resources.map(r=>r.path);
 assert.equal(new Set(paths).size,paths.length);
 for(const p of ['origin-backup/banc-r33f/index.html','origin-backup/banc-r33f/sw.mjs','supplement/migration-v6-r33e.mjs','origin-backup/picker-intake-v1.mjs'])assert.ok(paths.includes(p));
 assert.ok(!paths.some(p=>/admi|rehydrat|native-activity\/.*(?:index\.html|ui\.mjs|sw\.mjs)|navigation|gps/i.test(p)));
});
test('R33F exact top-level secure canonical address',()=>{
 assert.doesNotThrow(()=>assertMigrationEntry(new URL(ORIGIN+PATH),true,true));
 assert.doesNotThrow(()=>assertMigrationEntry(new URL('http://127.0.0.1:8080'+PATH),true,true));
 for(const u of [ORIGIN+PATH+'?demo=1',ORIGIN+PATH+'#demo',ORIGIN+'/index.html','https://other.invalid'+PATH])assert.throws(()=>assertMigrationEntry(new URL(u),true,true));
 assert.throws(()=>assertMigrationEntry(new URL(ORIGIN+PATH),false,true));assert.throws(()=>assertMigrationEntry(new URL(ORIGIN+PATH),true,false));
});
test('R33F one forward action, no live database open, distinct temporary scopes',async()=>{
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),ui=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 assert.equal([...html.matchAll(/<button\b/g)].length,2);
 assert.match(html,/id="go" disabled/);assert.match(html,/Un seul téléphone aujourd’hui/);
 assert.doesNotMatch(ui,/indexedDB\.(?:open|deleteDatabase)|localStorage\.(?:clear|setItem|removeItem)|navigator\.bluetooth|navigator\.geolocation|\bfetch\(/);
 assert.match(ui,/makeMigrationReceipt\(files,pass,o\)/);
 assert.match(ui,/mode==='target'&&portable&&\$\('isolated'\)\.checked/);
 assert.match(ui,/const p=\$\('password'\)\.value;clearSecret\(\)/);
 assert.match(ui,/ccai-r33f-encrypted-intake-v1/);assert.match(ui,/ccai-r33f-clear-spool-v1/);
});

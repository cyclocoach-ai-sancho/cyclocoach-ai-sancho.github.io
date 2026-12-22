import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
import {assertTargetEntry,PATH,ORIGIN} from './entry.mjs';
test('R33J independent exact scope and recovery module',async()=>{
 const entries=await collect(),paths=entries.map(x=>x.path);
 for(const p of ['supplement/migration-relink-r33i.mjs','supplement/migration-v6-r33e.mjs','origin-backup/picker-intake-v1.mjs','native-activity/banc-r33j/index.html','native-activity/banc-r33j/sw.mjs'])assert.ok(paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
 assert.ok(!paths.some(p=>/banc-r32an|banc-r32aq|banc-r33f|banc-r33g/.test(p)));
});
test('canonical entry refuses other paths/origins, frames, query and fragment',()=>{
 const u=new URL(PATH,ORIGIN);assert.doesNotThrow(()=>assertTargetEntry(u,true,true));assert.doesNotThrow(()=>assertTargetEntry(new URL(PATH,'http://127.0.0.1:8123'),true,true));
 for(const [url,secure,top] of [[u,false,true],[u,true,false],[new URL(PATH+'?x=1',ORIGIN),true,true],[new URL(PATH+'#x',ORIGIN),true,true],[new URL(PATH,'https://example.invalid'),true,true],[new URL('/native-activity/banc-r33g/index.html',ORIGIN),true,true]])assert.throws(()=>assertTargetEntry(url,secure,top),/BANC-R33J/);
});
test('only recovery core exposed; strict preflight precedes intake and secret cleared before await; no ticket/download or write',async()=>{
 const s=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(s,/restoreMigrationCopy|makeMigrationReceipt|verifyMigrationTarget|rereadMigrationCopy|indexedDB\.open|deleteDatabase|localStorage\.clear|localStorage\.setItem|\.download\s*=/);
 const a=s.slice(s.indexOf('async function acceptConsent'),s.indexOf("$('files').onchange"));assert.ok(a.indexOf('await preflight(signal)')<a.indexOf('await createEncryptedIntake'));
 const b=s.slice(s.indexOf('async function verifySelection'));assert.ok(b.indexOf('clearSecret()')<b.indexOf('await cacheProof(signal)'));
 assert.ok(b.indexOf('await closeIntake()')<b.indexOf("display('RELECTURE-OK'"));assert.match(b,/relinkMigrationCopy\(files,pass,portable/);
});

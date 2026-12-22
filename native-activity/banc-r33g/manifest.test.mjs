import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {collect,content} from './generate-manifest.mjs';
import {assertTargetEntry,PATH,ORIGIN} from './entry.mjs';
import {TICKET_SCHEMA,validateTicket,ticketFor} from './ticket.mjs';
import {MIGRATION_SCHEMA} from '../../supplement/migration-v6-r33e.mjs';
import {SNAPSHOT_SCHEMA} from '../../origin-backup/snapshot-v6.mjs';
const receipt={schema:MIGRATION_SCHEMA,format:SNAPSHOT_SCHEMA,volumeCount:2,closingFingerprint:'a'.repeat(64),rows:3,databases:1,snapshotBytes:1000,originalExportReceiptVerified:false};
const id='7eb92b6d-d758-41a3-af59-6f7bd4be0522',proof={id,rows:3,databases:1,isolatedCopyVerified:true,receiptMatched:true,temporaryRemoved:true,liveRestorePerformed:false,operationalDataRestored:false,activationAuthorized:false,restartVerified:false};
test('R33G independent immutable scope and exact dependencies',async()=>{
 const entries=await collect();const paths=entries.map(x=>x.path);
 for(const p of ['supplement/migration-v6-r33e.mjs','origin-backup/picker-intake-v1.mjs','native-activity/banc-r33g/ticket.mjs','native-activity/banc-r33g/index.html','native-activity/banc-r33g/sw.mjs'])assert.ok(paths.includes(p),p);
 assert.equal(await readFile(new URL('./manifest.mjs',import.meta.url),'utf8'),content(entries));
 assert.ok(!paths.some(p=>/banc-r32an|banc-r32aq|banc-r33f/.test(p)));
});
test('target entry rejects other origins, paths, frames, parameters and insecure contexts',()=>{
 const u=new URL(PATH,ORIGIN);assert.doesNotThrow(()=>assertTargetEntry(u,true,true));assert.doesNotThrow(()=>assertTargetEntry(new URL(PATH,'http://127.0.0.1:8123'),true,true));
 for(const [url,secure,top] of [[u,false,true],[u,true,false],[new URL(PATH+'?x=1',ORIGIN),true,true],[new URL(PATH+'#x',ORIGIN),true,true],[new URL(PATH,'https://example.invalid'),true,true],[new URL('/native-activity/banc-r33f/index.html',ORIGIN),true,true]])assert.throws(()=>assertTargetEntry(url,secure,top),/BANC-R33G/);
});
test('strict ticket, refused absent proof, modified schema, invalid id or activation',()=>{
 const t=ticketFor(receipt,proof);assert.deepEqual(t,{schema:TICKET_SCHEMA,candidateId:id,receipt});assert.ok(Object.isFrozen(t)&&Object.isFrozen(t.receipt));
 for(const x of [{...t,extra:true},{...t,candidateId:'unknown'},{...t,receipt:{...receipt,extra:true}},{...t,schema:'wrong'}])assert.throws(()=>validateTicket(x));
 for(const x of [{...proof,rows:7},{...proof,receiptMatched:false},{...proof,activationAuthorized:true},{...proof,restartVerified:true},{...proof,temporaryRemoved:false}])assert.throws(()=>ticketFor(receipt,x));
});
test('target screen separates verification/copy/re-read, refuses live operations, clears secret, preflights before reception',async()=>{
 const s=await readFile(new URL('./ui.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(s,/indexedDB\.open|deleteDatabase|localStorage\.clear|localStorage\.setItem|\.admit\(/);
 const accept=s.slice(s.indexOf('async function acceptConsent'),s.indexOf("$('files').onchange"));assert.ok(accept.indexOf('await preflight(signal)')<accept.indexOf('await createEncryptedIntake'));
 const copy=s.slice(s.indexOf('async function makeCopy'),s.indexOf('function summary'));assert.ok(copy.indexOf('clearSecret()')<copy.indexOf('await inputs(signal)'));assert.match(copy,/\$\('isolated'\)\.checked/);
 assert.ok(copy.indexOf('await closeIntake()')<copy.indexOf("summary('COPIE-ISOLEE-OK'"));
 assert.match(s,/verifyMigrationTarget\(files,pass,portable,o\)/);assert.match(s,/rereadMigrationCopy\(files,pass,portable,ticket\.candidateId/);
});

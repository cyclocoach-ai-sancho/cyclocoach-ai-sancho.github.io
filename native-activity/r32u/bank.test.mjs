import test from 'node:test';import assert from 'node:assert/strict';
import {assertBankScope} from './bank-scope.mjs';
import {createNativeActivityDeviceBank} from './device-store-bank.mjs';
import {createNativeRecorderDeviceBank} from './device-recorder-bank.mjs';
import {recoveryAwareSourceIdbV4} from '../../startup/recovery-source-v4.mjs';
import {validateExportReceipt} from '../../origin-backup/saved-copy-v4.mjs';
test('public deployment is blocked, only secure loopback bank may create reserved device store',()=>{
 for(const hostname of ['cyclocoach-ai-sancho.github.io','localhost.example.com','192.168.1.1'])assert.throws(()=>assertBankScope({hostname},true),/BANC-LOCAL/);
 assert.throws(()=>assertBankScope({hostname:'127.0.0.1'},false),/BANC-LOCAL/);assert.doesNotThrow(()=>assertBankScope({hostname:'127.0.0.1'},true));assert.throws(()=>createNativeActivityDeviceBank({explicit:true}),/BANC-LOCAL/);assert.throws(()=>createNativeRecorderDeviceBank({explicit:true,store:{deviceBankOnly:true},source:{}}),/BANC-LOCAL/)
});
test('V4 backup read path enumerates only sources, preserves all unknown names and refuses unknown open',async()=>{
 const opened=[],idb={databases:async()=>[{name:'cyclocoach-native-activities-v1',version:1},{name:'cyclocoach-unknown',version:1}],open:n=>{opened.push(n);return n},cmp:()=>0};
 await assert.rejects(recoveryAwareSourceIdbV4({idb}),/CONSENTEMENT/);
 const read=await recoveryAwareSourceIdbV4({explicit:true,idb});assert.equal((await read.databases()).length,2);assert.equal(read.open('cyclocoach-native-activities-v1'),'cyclocoach-native-activities-v1');assert.throws(()=>read.open('cyclocoach-unknown'),/NON-RECENSEE/);assert.deepEqual(opened,['cyclocoach-native-activities-v1'])
});
test('V4 receipt binds exact format including legacy formats, no malformed receipt accepted',()=>{
 const r={schema:'CCAI-origin-export-receipt-v2',format:'CCAI-origin-snapshot-v4',closingFingerprint:'a'.repeat(64),volumeCount:2};
 assert.equal(validateExportReceipt(r),r);assert.equal(validateExportReceipt({...r,format:'CCAI-origin-snapshot-v3'}).format,'CCAI-origin-snapshot-v3');assert.throws(()=>validateExportReceipt({...r,volumeCount:0}),/RECU/);assert.throws(()=>validateExportReceipt({...r,format:'CCAI-origin-snapshot-v5'}),/RECU/)
});

import test from 'node:test';import assert from 'node:assert/strict';
import {validateExportReceipt,exportWithReceipt,verifySavedOriginVolumes} from './saved-copy-v1.mjs';
const receipt={schema:'CCAI-origin-export-receipt-v1',format:'CCAI-origin-snapshot-v3',volumeCount:2,closingFingerprint:'a'.repeat(64)};
test('receipt contains only the supported format, count and final encrypted fingerprint',()=>{
 assert.equal(validateExportReceipt(receipt),receipt);
 for(const bad of [{...receipt,secret:'never'},{...receipt,volumeCount:0},{...receipt,volumeCount:1.5},{...receipt,closingFingerprint:'x'.repeat(64)},{...receipt,format:'other'},null])assert.throws(()=>validateExportReceipt(bad),/RECU/);
});
test('verification and export require consent; no implicit storage access',async()=>{
 const poison={get databases(){throw Error('must not inspect')}};
 await assert.rejects(verifySavedOriginVolumes([], 'test secret phrase',{idb:poison}),/CONSENTEMENT/);
 const exp=exportWithReceipt('test secret phrase','test secret phrase',{idb:poison});await assert.rejects(exp.next(),/CONSENTEMENT/);
 const ctl=new AbortController();ctl.abort();
 await assert.rejects(verifySavedOriginVolumes([], 'test secret phrase',{explicit:true,signal:ctl.signal,idb:poison}),/CONSENTEMENT/);
});

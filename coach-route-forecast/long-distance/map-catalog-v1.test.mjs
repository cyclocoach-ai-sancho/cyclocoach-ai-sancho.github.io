import test from 'node:test';
import assert from 'node:assert/strict';
import {mapCatalog,revisionKey} from './map-catalog-v1.mjs';
import {inspectArchive,installArchive} from './map-archive-v1.mjs';
import {fixtureBundle} from '../../coach-map-review/legacy/banc-r19g-import-catalogue/fixtures.mjs';
import {verifyPack,sealPack} from '../../coach-route-choice/legacy/package.mjs';
import {a} from '../../coach-map-review/legacy/banc-r19g-import-catalogue/fixtures.mjs';
test('revision identity pins dataset, date, profile, source (not individual pack)',async()=>{
 const p=a(),key=await revisionKey(p);assert.equal(key,await revisionKey({...p,id:'other'}));for(const field of ['dataset','snapshot','source','profile'])assert.notEqual(key,await revisionKey({...p,[field]:p[field]+'-other'}));
});
test('catalog rejects invalid namespace, absent consent and wrong pack digest before IDB',async()=>{
 assert.throws(()=>mapCatalog({dbName:'cyclocoach-r27m-map-pilot-v1'}));const s=mapCatalog(),raw=await sealPack(a());await assert.rejects(s.install(raw),/CONSENTEMENT/);await assert.rejects(s.install(raw,{explicit:true,expectedSha:'0'.repeat(64)}),/EMPREINTE/);
});
test('legacy archive validation, expected exact archive SHA, and separate explicit installation',async()=>{
 const raw=await fixtureBundle(),blob=new Blob([raw]),sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('');
 await assert.rejects(inspectArchive(blob,{expectedArchiveSha:'a'.repeat(64)}),/EMPREINTE/);await assert.rejects(installArchive({},blob,{expectedArchiveSha:sha}),/CONSENTEMENT/);
 const view=await inspectArchive(blob,{expectedArchiveSha:sha});assert.equal(view.records.length,2);assert.equal(view.sourceAuthenticityProven,false);
 for(const r of view.records)assert.equal(await revisionKey((await verifyPack(r.raw)).meta),view.revision);
});

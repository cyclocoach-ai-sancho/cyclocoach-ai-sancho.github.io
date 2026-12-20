import test from 'node:test';import assert from 'node:assert/strict';
import {restoreSelectedOriginVolumes,listAllRecoveryCandidates,discardSelectedIncompleteCandidate} from './selected-restore-v1.mjs';
test('selected restore requires separate consent, listing and deletion require explicit scope',async()=>{
 const poison={get databases(){throw Error('must not inspect')}},id='f0000000-0000-4000-8000-000000000001';
 await assert.rejects(restoreSelectedOriginVolumes([], 'fixture secret',{explicit:true,idb:poison}),/CONSENTEMENT-COPIE-ISOLEE/);
 await assert.rejects(listAllRecoveryCandidates({idb:poison}),/CONSENTEMENT/);
 await assert.rejects(discardSelectedIncompleteCandidate('unknown',id,{explicit:true,confirmation:id,idb:poison}),/CONFIRMATION-SUPPRESSION/);
 await assert.rejects(discardSelectedIncompleteCandidate('CCAI-origin-snapshot-v3',id,{explicit:true,confirmation:'other',idb:poison}),/CONFIRMATION-SUPPRESSION/);
 const ctl=new AbortController();ctl.abort();await assert.rejects(restoreSelectedOriginVolumes([], 'fixture secret',{explicit:true,isolatedConfirmed:true,signal:ctl.signal,idb:poison}),/CONSENTEMENT/);
});
test('listing empty staging does not open or create any database',async()=>{
 let lists=0;const idb={databases:async()=>{lists++;return [{name:'CycloCoach',version:1}]},open(){throw Error('must not open')}};
 assert.deepEqual(await listAllRecoveryCandidates({explicit:true,idb}),[]);assert.equal(lists,3);
});

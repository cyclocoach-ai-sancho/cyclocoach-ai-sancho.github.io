import test from 'node:test';import assert from 'node:assert/strict';import {withRestoreLease,RESTORE_LOCK} from './recovery-lock-v1.mjs';import {listRecoveryCandidates,discardIncompleteCandidate} from './recovery-v1.mjs';
test('lease explicit, refuses busy or unavailable without invoking work',async()=>{
 let ran=0;const work=()=>++ran;await assert.rejects(withRestoreLease(work,{locks:null}),/INDISPONIBLE/);
 await assert.rejects(withRestoreLease(work,{locks:{request:async(n,o,f)=>{assert.equal(n,RESTORE_LOCK);assert.equal(o.ifAvailable,true);return f(null)}}}),/OCCUPEE/);
 assert.equal(ran,0);assert.equal(await withRestoreLease(work,{locks:{request:async(n,o,f)=>f({name:n})}}),1);
 const controller=new AbortController();controller.abort();await assert.rejects(withRestoreLease(work,{locks:{request:()=>{throw Error('Unexpected lock')}},signal:controller.signal}),/INTERROMPU/);
});
test('recovery read requires consent; absent staging is not created; delete requires exact explicit confirmation',async()=>{
 await assert.rejects(listRecoveryCandidates(),/CONSENTEMENT/);const idb={databases:async()=>[],open:()=>{throw Error('must not open')}};
 assert.deepEqual(await listRecoveryCandidates({explicit:true,idb}),[]);
 await assert.rejects(discardIncompleteCandidate('wrong',{explicit:true,confirmation:'wrong',idb}),/CONFIRMATION/);
 await assert.rejects(discardIncompleteCandidate('00000000-0000-4000-8000-000000000001',{explicit:true,confirmation:'other',idb}),/CONFIRMATION/);
});

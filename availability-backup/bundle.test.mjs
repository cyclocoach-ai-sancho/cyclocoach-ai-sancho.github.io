import test from 'node:test';
import assert from 'node:assert/strict';
import {baseline,applyWeek} from '../coach-availability/state.mjs';
import {seal,unseal,review} from './bundle.mjs';
import {restoreEmpty} from './restore.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),context={schema:'R22G-private-context-v1',availability:{headPresent:false,value:null}},seed=baseline(context,'d'.repeat(64)),pass='une phrase fictive longue';
const saved=applyWeek(seed,seed,{explicit:true,asOf:'2026-12-19',week:1,expectedRevision:0,selected:['2026-12-22','2026-12-24']},now);
test('availability-only encrypted exact roundtrip and fresh salt/nonce',async()=>{
 const a=await seal(saved,seed,now,pass),b=await seal(saved,seed,now,pass),ab=new Uint8Array(await a.arrayBuffer()),bb=new Uint8Array(await b.arrayBuffer());
 assert.equal(new TextDecoder().decode(ab.slice(0,8)),'CCAI27B1');assert.notDeepEqual(ab.slice(8,36),bb.slice(8,36));assert.ok(!new TextDecoder().decode(ab).includes('2026-12-22'));assert.deepEqual(await unseal(a,seed,now,pass),saved);
});
test('wrong password, altered header and ciphertext, foreign file and truncated backup refused',async()=>{
 const a=await seal(saved,seed,now,pass),bytes=new Uint8Array(await a.arrayBuffer());
 await assert.rejects(unseal(a,seed,now,'mauvaise phrase longue'),/AUTH/);
 const copy=bytes.slice();copy[23]^=1;await assert.rejects(unseal(new Blob([copy]),seed,now,pass),/AUTH/);
 const cipher=bytes.slice();cipher[cipher.length-1]^=1;await assert.rejects(unseal(new Blob([cipher]),seed,now,pass),/AUTH/);
 const foreign=bytes.slice();foreign.set(new TextEncoder().encode('CCAI25D1'));await assert.rejects(unseal(new Blob([foreign]),seed,now,pass),/FORMAT/);
 await assert.rejects(unseal(a.slice(0,35),seed,now,pass),/TAILLE/);
});
test('bound to original context, refuses future or empty or structurally modified state',async()=>{
 const a=await seal(saved,seed,now,pass),other=baseline(context,'e'.repeat(64));
 await assert.rejects(unseal(a,other,now,pass),/BASE/);await assert.rejects(unseal(a,seed,now-1,pass),/REVISION/);await assert.rejects(seal(seed,seed,now,pass),/PILOTE-VIDE/);
 await assert.rejects(seal({...saved,extra:true},seed,now,pass),/BASE/);
 await assert.rejects(seal({...saved,ledger:{...saved.ledger,days:[{date:'2026-12-22',available:90}]}},seed,now,pass));
});
test('preview distinguishes empty identical and occupied without mutating state or activating',async()=>{
 const next=applyWeek(saved,seed,{explicit:true,asOf:'2026-12-19',week:1,expectedRevision:1,selected:['2026-12-23']},now+1000);
 assert.deepEqual(review(seed,saved,seed,now),{status:'EMPTY',revision:1,days:7,available:2,activationAuthorized:false});
 assert.equal(review(saved,saved,seed,now).status,'IDENTICAL');assert.equal(review(next,saved,seed,now+1000).status,'OCCUPIED');assert.equal(seed.ledger.days.length,0);assert.equal(saved.ledger.days.filter(x=>x.available).length,2);
 await assert.rejects(restoreEmpty(seed,saved,{explicit:false}),/CONFIRMATION/);
});

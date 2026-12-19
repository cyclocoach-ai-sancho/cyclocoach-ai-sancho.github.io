import test from 'node:test';
import assert from 'node:assert/strict';
import {baseline,perform} from '../recovery-input/state.mjs';
import {seal,unseal,review} from './bundle.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),inventory={zone:'Europe/Paris',asOf:'2026-12-19',source:['a','b','c'].map(x=>x.repeat(64)),days:{}};
const ctx={calendar:{value:null},wellbeing:{value:null}},seed=baseline(ctx,inventory,'d'.repeat(64)),pass='une phrase fictive longue';
const feel={fatigue:'high',legs:'heavy',sleep:'poor',stress:'unknown',health:'usual'};
const saved=perform(seed,seed,inventory,{type:'journal',action:'save',feel,expectedRevision:0,explicit:true},now);
test('authenticated encrypted roundtrip exact, new salt and nonce each time',async()=>{
 const a=await seal(saved,seed,now,pass),b=await seal(saved,seed,now,pass),ab=new Uint8Array(await a.arrayBuffer()),bb=new Uint8Array(await b.arrayBuffer());
 assert.equal(new TextDecoder().decode(ab.slice(0,8)),'CCAI25D1');assert.notDeepEqual(ab.slice(8,36),bb.slice(8,36));assert.ok(!new TextDecoder().decode(ab).includes('heavy'));assert.deepEqual(await unseal(a,seed,now,pass),saved);
});
test('wrong phrase, authenticated header tampering and truncated data refused',async()=>{
 const a=await seal(saved,seed,now,pass),b=new Uint8Array(await a.arrayBuffer());
 await assert.rejects(unseal(a,seed,now,'mauvaise phrase longue'),/AUTH/);b[23]^=1;await assert.rejects(unseal(new Blob([b]),seed,now,pass),/AUTH/);
 await assert.rejects(unseal(a.slice(0,35),seed,now,pass),/TAILLE/);
});
test('different source, future record, empty pilot refused',async()=>{
 const a=await seal(saved,seed,now,pass),other=baseline(ctx,{...inventory,source:['e','b','c'].map(x=>x.repeat(64))},'d'.repeat(64));
 await assert.rejects(unseal(a,other,now,pass),/BASE/);await assert.rejects(unseal(a,seed,now-1,pass),/HORLOGE/);await assert.rejects(seal(seed,seed,now,pass),/PILOTE-VIDE/);
});
test('preview distinguishes empty, identical and occupied without mutating state',()=>{
 const next=perform(saved,seed,inventory,{type:'journal',action:'remove',expectedRevision:1,explicit:true},now+1000);
 assert.equal(review(seed,saved,seed,now).status,'EMPTY');assert.equal(review(saved,saved,seed,now).status,'IDENTICAL');assert.equal(review(next,saved,seed,now+1000).status,'OCCUPIED');
 assert.equal(review(saved,saved,seed,now).activationAuthorized,false);assert.equal(saved.journal.records.length,1);assert.equal(seed.journal.records.length,0);
});

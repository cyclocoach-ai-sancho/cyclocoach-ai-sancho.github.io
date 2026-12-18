import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyOverlap} from './review-l.mjs';
import {fixture} from '../context-migration/fixture.mjs';
import {digest,toHex} from './patch-bundle.mjs';
async function sample(){
 const bytes=new Uint8Array(20).fill(5),id=await digest(bytes),a='a'.repeat(64),b='b'.repeat(64);
 return {schema:'R22K-private-delta-v1',prior:{count:1,proof:a,base:b},target:{count:2,proof:'c'.repeat(64),base:b},fit:{id,hex:toHex(bytes)},root:{id,report:null},changes:[{id:'availability',before:null,after:{id:'availability',value:{'2026-12-19':90,'2026-12-20':0}}},{id:'wellness',before:null,after:{id:'wellness',value:{journal:[{date:'2026-12-18',fatigue:3,note:'',pain:false,sleep:'normal'}],goals:[]}}}]};
}
test('R22L compares shared dates without mapping duration or sensations',async()=>{
 const p=await sample(),c=fixture();c.availability.value.days[0].available=false;
 const before=JSON.stringify([p,c]),r=legacyOverlap(p,c);
 assert.deepEqual(r.availability,{shared:1,legacyOnly:1,positiveVsUnavailable:1});
 assert.deepEqual(r.wellbeing,{shared:1,legacyOnly:0,goals:0});assert.equal(r.legacyApplied,false);assert.equal(JSON.stringify([p,c]),before);
});
test('R22L preserves unknown legacy format without inference',async()=>{
 const p=await sample(),c=fixture();p.changes[1].after.value.extra=true;
 c.availability={headPresent:false,value:null};
 const r=legacyOverlap(p,c);assert.equal(r.wellbeing,null);assert.equal(r.availability.shared,0);assert.equal(r.availability.legacyOnly,2);assert.equal(r.legacyApplied,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {seal,unseal,digest,toHex,settingStatus} from './patch-bundle.mjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),pass='phrase fictive assez longue';
async function sample(){const bytes=new Uint8Array(20).fill(5),id=await digest(bytes);return {schema:'R22K-private-delta-v1',prior:{count:1,proof:a,base:b},target:{count:2,proof:c,base:b},fit:{id,hex:toHex(bytes)},root:{id,report:null},changes:[{id:'availability',before:null,after:{id:'availability',value:{'2026-12-20':90}}},{id:'wellness',before:null,after:{id:'wellness',value:{journal:[],goals:[]}}}]}}
test('R22K encrypted exact roundtrip and legacy qualification only',async()=>{const p=await sample(),b=await seal(p,pass);assert.deepEqual(await unseal(b,pass),p);assert.equal(settingStatus(p),'11');assert.ok(!(await b.text()).includes('wellness'));p.changes[1].after.value.extra='preserved';assert.equal(settingStatus(p),'10')});
test('R22K wrong password, altered bytes, wrong FIT hash refused',async()=>{const p=await sample(),b=await seal(p,pass);await assert.rejects(unseal(b,'wrong longer pass'),/AUTH/);const t=new Uint8Array(await b.slice(-1).arrayBuffer());t[0]^=1;await assert.rejects(unseal(new Blob([b.slice(0,-1),t]),pass),/AUTH/);p.fit.id=a;await assert.rejects(seal(p,pass),/FIT-HASH/)});

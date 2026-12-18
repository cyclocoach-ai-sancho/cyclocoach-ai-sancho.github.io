import test from 'node:test';
import assert from 'node:assert/strict';
import {seal,unseal,counts,serialize} from './bundle.mjs';
const pass='test fictif longue phrase';
import {fixture} from './fixture.mjs';
test('R22G encrypted roundtrip, fresh ciphertext and exact values',async()=>{const p=fixture(),a=await seal(p,pass),b=await seal(p,pass);assert.deepEqual(await unseal(a,pass),p);assert.notDeepEqual(await a.arrayBuffer(),await b.arrayBuffer());assert.deepEqual(counts(p),{calendar:0,wellbeing:1,availability:1});assert.ok(!(await a.text()).includes('wellbeing'))});
test('R22G bad password and tamper refused',async()=>{const a=await seal(fixture(),pass);await assert.rejects(unseal(a,'wrong secret long enough'),/AUTH/);const tail=new Uint8Array(await a.slice(-1).arrayBuffer());tail[0]^=1;await assert.rejects(unseal(new Blob([a.slice(0,-1),tail]),pass),/AUTH/)});
test('R22G no unknown fields, wrong schema, short password',async()=>{const p=fixture();p.calendar.value.extra='no';assert.throws(()=>serialize(p));await assert.rejects(seal(fixture(),'short'),/PASSWORD/);const q=fixture();q.availability.value.days.push(q.availability.value.days[0]);assert.throws(()=>serialize(q))});

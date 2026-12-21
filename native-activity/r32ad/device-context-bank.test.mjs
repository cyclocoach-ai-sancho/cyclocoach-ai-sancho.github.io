import test from 'node:test';import assert from 'node:assert/strict';
import {createRouteContextDeviceBank} from './device-context-bank.mjs';
test('DEVICE route writer and native comparison are unavailable remotely',()=>{
 assert.throws(()=>createRouteContextDeviceBank({explicit:true,idb:{},keyRange:{},locks:{}}),/BANC-LOCAL-UNIQUEMENT/)
});

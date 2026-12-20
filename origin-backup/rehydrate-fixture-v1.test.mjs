import test from 'node:test';import assert from 'node:assert/strict';
import {rehydrateFixtureVolumes} from './rehydrate-fixture-v1.mjs';
test('rehydration fixture is never implicit, never accepts a live-target request',async()=>{
 const poison={get databases(){throw Error('must not inspect')}};
 await assert.rejects(rehydrateFixtureVolumes([], 'fixture secret',{explicit:true,idb:poison}),/CONSENTEMENT-FIXTURE/);
 await assert.rejects(rehydrateFixtureVolumes([], 'fixture secret',{fixtureOnly:true,idb:poison}),/CONSENTEMENT-FIXTURE/);
 const ctl=new AbortController();ctl.abort();await assert.rejects(rehydrateFixtureVolumes([], 'fixture secret',{explicit:true,fixtureOnly:true,idb:poison,signal:ctl.signal}),/CONSENTEMENT-FIXTURE/);
});

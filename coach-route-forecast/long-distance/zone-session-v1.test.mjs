import test from 'node:test';
import assert from 'node:assert/strict';
import {locatePair,openLongSession} from './zone-session-v1.mjs';
import {sessionBindings} from './zone-session-binding-v1.mjs';
const stream=(n,breakAt=-1)=> (async function*(){for(let i=0;i<n;i++)yield {index:i,firstOrdinal:i*10+(i===breakAt?1:0),lastOrdinal:(i+1)*10,reason:i===0?'DEPART':i===breakAt?'SEGMENT-EXPLICITE':'CONTINUITE-TECHNIQUE'}})();
test('sequential bounded lookahead and exact boundary selects next pair, no total window limit',async()=>{
 const iter=stream(100000);const r=await locatePair(iter,654320);assert.equal(r.first.index,65432);assert.equal(r.second.index,65433);assert.equal(r.lookahead.index,65434);assert.equal((await iter.next()).value.index,65435);
});
test('resume in last window and refuse single window or joining explicit break',async()=>{
 const r=await locatePair(stream(4),35);assert.equal(r.first.index,2);assert.equal(r.second.index,3);assert.equal(r.lookahead,null);
 const x=await locatePair(stream(4),40);assert.equal(x.first.index,2);assert.equal(x.second.index,3);
 const b=await locatePair(stream(4,2),18);assert.equal(b.first.index,0);assert.equal(b.second.index,1);assert.equal(b.lookahead.reason,'SEGMENT-EXPLICITE');
 await assert.rejects(locatePair(stream(1),5),/SANS-PAIRE/);await assert.rejects(locatePair(stream(2,1),10),/SANS-PAIRE/);
});
test('explicit session consent and isolated binding namespace',async()=>{
 await assert.rejects(openLongSession({}),/CONSENTEMENT/);assert.throws(()=>sessionBindings({dbName:'cyclocoach-long-journeys-v1'}));await assert.rejects(sessionBindings().bind({},{}),/CONSENTEMENT/);
});

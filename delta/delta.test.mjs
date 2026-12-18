import test from 'node:test';
import assert from 'node:assert/strict';
import {compareCatalogue,rootDelta,token,parseToken} from './delta-proof.mjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),d='d'.repeat(64),e='e'.repeat(64);
test('R22J exact prefix, divergent prefix and base distinction',async()=>{
 const old={source:[a,b,c],rows:[{}]},next={source:[a,b,d],rows:[{},{}]},prior=await token(old);
 assert.deepEqual(parseToken(prior.count+'.'+prior.proof+'.'+prior.base),prior);
 assert.deepEqual(await compareCatalogue(next,prior,async()=>old),{status:'PREFIXE-OK',plus:1});
 assert.equal((await compareCatalogue(next,prior,async()=>({...old,source:[a,b,e]}))).status,'PREFIXE-ECART');
 assert.equal((await compareCatalogue({...next,source:[a,c,d]},prior,async()=>old)).status,'BASE-ECART');
});
test('R22J exact FIT matches under any provenance and settings mask',()=>{
 const x={rides:[{id:a}],settings:[{id:'profile',value:{rest:50}}]},live={ids:[a,b,c],settings:[{id:'profile',value:{rest:51}}]},cat={manifest:{activities:[{primary:{id:a},alternate:{id:b}}]}};
 const r=rootDelta(x,live,cat);assert.equal(r.represented,1);assert.equal(r.unrepresented,1);assert.equal(r.missing,0);assert.equal(r.settings,'10000000000');assert.equal(r.unknownSettings,false);
});

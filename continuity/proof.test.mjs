import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueProof,compareRoot} from './proof.mjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
test('R22I identity changes with catalogue or FIT count',async()=>{
 const x={source:[a,b,c],rows:[{}]};assert.equal(await catalogueProof(x),await catalogueProof(structuredClone(x)));assert.notEqual(await catalogueProof(x),await catalogueProof({...x,source:[a,c,c]}));assert.notEqual(await catalogueProof(x),await catalogueProof({...x,rows:[{},{}]}));
});
test('R22I root changes separated, object order not a change',()=>{
 const x={rides:[{id:a,report:{x:1,y:2}}],settings:[{id:'profile',value:{a:1,b:2}}]};
 assert.equal(compareRoot(x,{rides:[{id:a,report:{y:2,x:1}}],settings:[{id:'profile',value:{b:2,a:1}}]}),'0000');
 assert.equal(compareRoot(x,{rides:[{id:b}],settings:[]}),'1110');
 assert.equal(compareRoot(x,{rides:[{id:a,report:{x:3}}],settings:x.settings}),'0001');
});

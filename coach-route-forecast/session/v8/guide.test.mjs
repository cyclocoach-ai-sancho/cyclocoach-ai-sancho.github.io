import test from 'node:test';
import assert from 'node:assert/strict';
import {createGuide,timeLeft,due,PHASE_MS} from './guide.mjs';
test('exact minimum 40 minutes, no premature transition',()=>{
 assert.equal(timeLeft(0),PHASE_MS);assert.equal(timeLeft(PHASE_MS-1),1);assert.equal(due(PHASE_MS-1),false);assert.equal(due(PHASE_MS),true);assert.equal(timeLeft(PHASE_MS+99),0);assert.equal(due(NaN),false);
});
test('headless audio fixture requires acknowledgement, deduplicates step and does not claim delivery',async()=>{
 let oscillators=0,renders=0;
 const ctx={state:'suspended',currentTime:0,destination:{},resume:async()=>{ctx.state='running'},createOscillator(){oscillators++;return {frequency:{},connect(){},start(){},stop(){}}},createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
 const g=createGuide({context:()=>ctx,render:()=>renders++});
 assert.equal(g.step('first','a','b'),false);assert.equal(oscillators,0);
 assert.equal(await g.test(),true);assert.equal(oscillators,3);assert.equal(g.summary().soundConfirmedByUser,false);assert.equal(g.confirm(),true);
 assert.equal(g.step('next','a','b'),true);assert.equal(g.step('next','a','b'),false);assert.equal(oscillators,5);
 ctx.state='suspended';assert.equal(g.step('deadline','','',{urgent:true}),false);assert.equal(g.summary().tonesUnavailable,1);assert.equal(g.summary().hiddenDeadlineSoundGuaranteed,false);assert.equal(g.summary().audibilityProven,false);assert.equal(renders,4);
});
test('missing audio cannot pass the audible preflight',async()=>{
 const g=createGuide({context:()=>{throw Error('disabled')}});assert.equal(await g.test(),false);assert.equal(g.confirm(),false);assert.equal(g.summary().soundConfirmedByUser,false);
});

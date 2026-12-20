import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from './view.mjs';
import {buildCandidateGraph} from '../coach-route-choice/legacy/package.mjs';
import {fixtureBody} from '../coach-route-choice/view.mjs';
const now=Date.UTC(2026,11,20);
function graph(pairs){return {nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.01,lon:2}],[3,{lat:48.01,lon:2.01}],[4,{lat:48,lon:2.01}],[5,{lat:48.02,lon:2}]]),edges:pairs.map(([from,to,wayId=1])=>({from,to,wayId,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false}}
const ring=[[1,2],[2,3],[3,4],[4,1]],both=xs=>xs.flatMap(([a,b])=>[[a,b],[b,a]]);
test('a directed ring is found even with a dead-end branch',()=>{const v=analyze(graph([...ring,...both([[2,5]])]),{minKm:.5,maxKm:10});assert.equal(v.coreNodes,4);assert.equal(v.inRange,1);assert.equal(v.examples[0].edges,4);assert.equal(v.examples[0].elevationGain,null);assert.equal(v.routingAuthorized,false)});
test('impossible direction and repeated out-and-back cannot be promoted',()=>{assert.equal(analyze(graph([[1,2],[2,3],[3,4],[1,4]]),{minKm:.1}).directedCycles,0);assert.equal(analyze(graph(both([[1,2],[2,3],[3,5]])),{minKm:.1}).directedCycles,0)});
test('reverse duplicates and ambiguous parallel ways excluded',()=>{assert.equal(analyze(graph(both(ring)),{minKm:.1}).directedCycles,1);assert.equal(analyze(graph([...ring,[1,2,2]]),{minKm:.1}).directedCycles,0)});
test('bounded work and route qualification remain separate',()=>{const v=analyze(graph(both(ring)),{maxWork:1,minKm:.1});assert.equal(v.work,1);assert.equal(v.limited,true);assert.equal(v.exhaustive,false);assert.equal(v.activationAuthorized,false);assert.equal(analyze(graph(ring),{minKm:10}).inRange,0)});
test('reuses strict map filters rather than upgrading an excluded way',()=>{const body=fixtureBody(now);const real=analyze(buildCandidateGraph([body]),{minKm:.1});assert.ok(real.directedCycles>0);for(const w of body.elements.filter(x=>x.type==='way'))w.tags.surface='gravel';assert.equal(analyze(buildCandidateGraph([body]),{minKm:.1}).directedCycles,0)});

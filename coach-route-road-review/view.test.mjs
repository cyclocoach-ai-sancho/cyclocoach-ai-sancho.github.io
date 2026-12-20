import test from 'node:test';
import assert from 'node:assert/strict';
import {inverse} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildIndex,match,diagnostic,reviewLot} from './view.mjs';
import {buildCandidateGraph} from '../coach-route-choice/legacy/package.mjs';
import {fixtureBody} from '../coach-route-choice/view.mjs';
const p=(x,y)=>({...inverse(700000+x,6600000+y),ele:null});
function graph(pairs,coords=[[0,0],[1000,0],[1000,1000],[0,1000]]){return {nodes:new Map(coords.map(([x,y],i)=>[i+1,p(x,y)])),edges:pairs.map(([from,to,wayId=1])=>({from,to,wayId,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false}}
function trace(coords){const pts=[];for(let i=1;i<coords.length;i++){const [x,y]=coords[i-1],[a,b]=coords[i],n=Math.ceil(Math.hypot(a-x,b-y)/100);for(let j=0;j<n;j++)pts.push(p(x+(a-x)*j/n,y+(b-y)*j/n))}pts.push(p(...coords.at(-1)));return {type:'trace',segments:[pts]}}
const ring=[[1,2],[2,3],[3,4],[4,1]],square=[[0,0],[1000,0],[1000,1000],[0,1000],[0,0]];
test('full directed loop and actual off-graph negative, no road validation',()=>{const v=diagnostic(graph(ring),{minKm:.1,maxKm:10});assert.equal(v.passed,true);assert.equal(v.generated.continuous,true);assert.equal(v.generated.exactGraphChain,true);assert.equal(v.generated.roadValidated,false);assert.equal(v.outside.nearby,0)});
test('reversed one-way track and disconnected gap fail even when samples near roads',()=>{const v=buildIndex(graph(ring));assert.equal(match(v,trace([...square].reverse())).continuous,false);const g=graph([[1,2],[3,4]],[[0,0],[500,0],[500,0],[1100,0]]);const x=match(buildIndex(g),trace([[0,0],[1100,0]]));assert.equal(x.nearby,x.samples);assert.equal(x.continuous,false)});
test('parallel disconnected roads cannot be stitched by proximity',()=>{const g=graph([[1,2],[3,4]],[[0,0],[550,0],[550,4],[1200,4]]);const v=match(buildIndex(g),trace([[0,0],[550,0],[550,4],[1200,4]]));assert.equal(v.continuous,false);assert.ok(v.nearby>0)});
test('surface filter reused, gravel not in retained graph',()=>{const b=fixtureBody(Date.UTC(2026,11,20));const g=buildCandidateGraph([b]),index=buildIndex(g);assert.ok(index.edges.length>0);assert.ok(index.edges.every(e=>e.wayId!==13));for(const e of b.elements.filter(e=>e.type==='way'))e.tags.surface='gravel';assert.equal(buildIndex(buildCandidateGraph([b])).edges.length,0)});
test('one GPX or several: no fabricated altitude, no original mutation, gaps refused',()=>{const t=trace(square),before=JSON.stringify(t),v=reviewLot(graph(ring),[{id:'ok',item:t},{id:'bad',item:{type:'trace',segments:[[p(0,0),p(1000,0)]]}}]);assert.equal(v.continuous,1);assert.equal(v.rows[1].reason,'LACUNE');assert.equal(v.roadValidated,false);assert.equal(JSON.stringify(t),before)});
test('budget exhaustion and unsupported projection explicit; no false completion',()=>{const index=buildIndex(graph(ring)),v=match(index,trace(square),{samples:40000,work:0});assert.equal(v.reason,'SAMPLES-LIMITE');assert.equal(v.continuous,false);assert.equal(match(index,{type:'trace',segments:[[{lat:-40,lon:2},{lat:-40.001,lon:2}]]}).reason,'HORS-PROJECTION')});

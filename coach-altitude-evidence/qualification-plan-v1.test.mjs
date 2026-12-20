import test from 'node:test';
import assert from 'node:assert/strict';
import {enumerate,freeze} from './qualification-plan-v1.mjs';
import {digestPlan} from './qualification-audit.mjs';
const g={nodes:[{id:1,lat:49,lon:.1},{id:2,lat:49.002,lon:.1},{id:3,lat:49.0021,lon:.1}],edges:[{from:1,to:2,wayId:1},{from:2,to:1,wayId:1},{from:2,to:3,wayId:1}]};
test('two directions on same physical edge share section; short edges excluded, sampled at 5m',()=>{let x=enumerate(g);assert.equal(x.length,4);assert.equal(new Set(x.map(r=>r.section)).size,1);assert.ok(x.every(r=>r.points.length===r.spanM/5+1))});
test('freeze deterministic before reference, geometry separate, digest bound, no activation',()=>{const r=enumerate(g),a=freeze(r,{frozenAt:123}),b=freeze(r.reverse(),{frozenAt:123});assert.deepEqual(a,b);assert.equal(a.plan.digest,digestPlan(a.plan));assert.equal(a.plan.windows[0].points,undefined);assert.equal(a.activationAuthorized,false);assert.equal(a.qualified,false);assert.equal(freeze(r,{frozenAt:123,eligible:()=>false}).plan.windows.length,0)});

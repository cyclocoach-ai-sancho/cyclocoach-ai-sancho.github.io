import {test} from 'node:test';import assert from 'node:assert/strict';import {angleRadians,gradePercent,reversal,falseGradeFromAcceleration} from './inertial-grade-study.mjs';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10);
test('grade uses forward axis and signed pitch, not raw device display pitch',()=>{for(const g of [-12,-1,0,1,6,12]){const a=Math.atan(g/100);near(gradePercent(angleRadians([0,0,1],[Math.cos(a),0,Math.sin(a)])),g);}});
test('roll alone does not change grade with known bicycle axis',()=>near(gradePercent(angleRadians([0,Math.sin(.3),Math.cos(.3)],[1,0,0])),0));
test('static reversal separates true plane tilt and constant angle offset',()=>{const a=Math.atan(.03),b=.02;const r=reversal(a+b,-a+b);near(r.offsetRadians,b);near(r.gradePercent,3);assert.equal(r.status,'INDICATIVE-STATIC');});
test('movement creates pseudo-slope; zero at unknown stop is invalid',()=>{near(falseGradeFromAcceleration(.1),100*.1/9.80665);assert.ok(gradePercent(Math.PI/90)>3.49);assert.throws(()=>angleRadians([0,0,0],[1,0,0]));});

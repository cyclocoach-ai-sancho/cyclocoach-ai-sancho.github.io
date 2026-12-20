import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,syntheticGPX} from './bench-v1.mjs';
import {readGPXEvents} from './gpx-stream-v1.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
test('exact synthetic 150 and >1000 km fixtures decoded as intended, without whole-file text',async()=>{
 for(const c of cases){const b=syntheticGPX(c);b.arrayBuffer=b.text=()=>{throw Error('whole-file read')};let n=0,distance=0,last=null;for await(const p of readGPXEvents(b,{selection:'track-0'})){if(last)distance+=metres(last,p);last=p;n++}assert.equal(n,c.points);assert.ok(Math.abs(distance-(c.points-1)*c.stepM)<distance*.01)}
});

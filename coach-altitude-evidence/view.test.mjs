import test from 'node:test';
import assert from 'node:assert/strict';
import {inverse} from './legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {mask,replay,terrainAudit,project} from './view.mjs';
const ride=(start,z=5)=>Array.from({length:101},(_,i)=>({...inverse(700000+5*i,6600000),time:start+i,distance:i*5,alt:100+z*i*.05}));
test('prior-only replay and independently measured differences',()=>{const v=replay(ride(5000,6),[ride(1000),ride(3000)]);assert.ok(v.candidates>0&&v.pairedWindows>0);assert.ok(Math.abs(v.median100-1)<1e-8);assert.ok(Math.abs(v.median40-1)<1e-8);assert.equal(v.activationAuthorized,false);assert.equal(v.roadElevationProven,false)});
test('one prior or missing data does not manufacture evidence',()=>{assert.equal(replay(ride(5000),[ride(1000)]).median100,null);assert.equal(project([]).referenceWindows,0);assert.equal(replay(ride(5000).map(p=>({...p,alt:null})),[ride(1000),ride(3000)]).pairedWindows,0)});
test('strict timer gaps remain gaps and unordered rows rejected',()=>{const r=ride(5000);const a=mask(r,[[5000,5020],[5021,5100]]);assert.equal(a[21].lat,null);assert.equal(a[22].alt,r[22].alt);assert.equal(mask(r.reverse(),[[5000,5100]]),null)});
test('terrain audit is incomplete and is not road evidence',()=>{assert.equal(terrainAudit.nodesTerrainCovered,525);assert.equal(terrainAudit.roadElevationProven,false);assert.ok(terrainAudit.edgeEndpointsTerrainCovered<terrainAudit.directedEdges)});

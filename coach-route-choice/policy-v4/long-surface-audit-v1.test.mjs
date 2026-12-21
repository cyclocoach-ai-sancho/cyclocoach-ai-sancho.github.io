import test from 'node:test';import assert from 'node:assert/strict';
import {buildSourceRoadGraph} from './source-graph-v4.mjs';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {surfaceCycleBounds,summarizeSurfacePool,auditLongSurfaces} from './long-surface-audit-v1.mjs';
import {surfaceWarning,advisoryUnreportedPercent} from './surface-warning-v1.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z';
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),way=(id,n,hard=true)=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...(hard?{surface:'asphalt'}:{})}});
const nodes=[node(1,49,.1),node(2,49,.3),node(3,49.15,.3),node(4,49.15,.1),node(5,49,.4),node(6,49,.6),node(7,49.15,.6),node(8,49.15,.4)];
const ways=[way(10,[1,2]),way(20,[2,3]),way(30,[3,4]),way(40,[4,1]),way(50,[2,5]),way(60,[5,6],false),way(70,[6,7],false),way(80,[7,8]),way(90,[8,5])];
const graph=buildSourceRoadGraph({dataset,snapshot,boxes:[[48,.01,50,1]],nodes,ways,relations:[]});
const perimeter=(ids)=>ids.reduce((n,id,i)=>n+metres(graph.nodes.get(id),graph.nodes.get(ids[(i+1)%ids.length])),0)/1000;
test('biconnected bound excludes bridges and cannot add disconnected reported loops',()=>{
 const b=surfaceCycleBounds(graph),a=perimeter([1,2,3,4]),c=perimeter([5,6,7,8]);
 assert.equal(b.fullCycleBlocks,2);assert.equal(b.reportedCycleBlocks,1);assert.equal(b.declaredHardCycleBlocks,1);
 assert.ok(Math.abs(b.maxFullBlockKm-Math.max(a,c))<1e-8);assert.ok(Math.abs(b.upperBoundKmByCap[0]-a)<1e-8);
 assert.ok(b.maxFullBlockKm<a+c);assert.equal(b.actualCycleLengthProven,false);
});
test('parallel way identity excluded rather than inflating bound',()=>{
 const g=buildSourceRoadGraph({dataset,snapshot,boxes:[[48,.01,50,1]],nodes,ways:[...ways,way(999,[1,2])],relations:[]});
 const b=surfaceCycleBounds(g);assert.equal(b.fullCycleBlocks,1);assert.equal(b.reportedCycleBlocks,0);assert.equal(b.upperBoundKmByCap[0],0);
});
test('same pool caps monotonic, cyclic rotations not counted as new physical loops',()=>{
 const routes=generateLoopsV4(graph,{minKm:50,maxKm:75,targetKm:62.5,limit:20,maxOverlap:1}).candidates;
 assert.equal(routes.length,2);
 const rotated={...routes[0],edges:routes[0].edges.slice(1).concat(routes[0].edges[0])};
 const p=summarizeSurfacePool(graph,[...routes,rotated],{targetKm:62.5});
 assert.equal(p.pool,2);assert.equal(p.byCap[0].eligible,1);assert.equal(p.byCap[25].eligible,1);
 assert.equal(p.byCap[100].eligible,2);assert.equal(p.advisoryWarningCount,1);
 assert.ok(p.byCap[0].minUnreportedPercent===0);
 assert.equal(p.activationAuthorized,false);assert.equal(p.navigationAuthorized,false);
});
test('synthetic 50–150 audit includes empty bands, guards and explicit non-exhaustive semantics',()=>{
 const r=auditLongSurfaces(graph,{maxWorkPerPass:100000,rootMaxWork:100000});
 assert.equal(r.rows.length,4);assert.equal(r.rows[0].combined.pool,2);assert.equal(r.rows[3].combined.pool,0);
 assert.equal(r.rows[3].combined.minDistanceKm,null);assert.equal(r.defaultCapChanged,false);assert.equal(r.exhaustive,false);assert.equal(r.actualDepartureKnown,false);
 for(const row of r.rows)assert.equal(row.combined.byCap[100].eligible,row.combined.pool);
});
test('warning threshold is distinct from exclusion cap, no false certainty',()=>{
 assert.equal(advisoryUnreportedPercent,25);
 const p={unreportedPercent:25,maxUnreportedPercent:100,status:'ELIGIBLE-FOR-REVIEW'};
 assert.equal(surfaceWarning(p).visible,false);
 const w=surfaceWarning({...p,unreportedPercent:25.01});
 assert.equal(w.visible,true);assert.match(w.text,/25 %/);assert.match(w.text,/pas une preuve/);assert.equal(w.changesAdmission,false);
 assert.equal(surfaceWarning({...p,unreportedPercent:90,maxUnreportedPercent:0,status:'UNREPORTED-LIMIT-EXCEEDED'}).visible,true);
 assert.equal(surfaceWarning({...p,unreportedPercent:70},{threshold:80}).visible,false);
 for(const x of [NaN,-.1,100.1])assert.throws(()=>surfaceWarning({unreportedPercent:x}),/SURFACE-WARNING/);
});

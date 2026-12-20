import test from 'node:test';import assert from 'node:assert/strict';
import {generateLoopsV4} from './loop-candidates-v4.mjs';
import {generateDepartureLoopsV4} from './departure-loops-v4.mjs';
import {buildSourceRoadGraph} from './source-graph-v4.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',size=7,nodes=[],ways=[];let id=100;
for(let y=0;y<size;y++)for(let x=0;x<size;x++)nodes.push({type:'node',id:1+x+y*size,lat:49+y*.006,lon:.1+x*.009,tags:{}});
for(let y=0;y<size;y++)for(let x=0;x<size;x++){const n=1+x+y*size;if(x+1<size)ways.push({type:'way',id:id++,nodes:[n,n+1],tags:{highway:'tertiary'}});if(y+1<size)ways.push({type:'way',id:id++,nodes:[n,n+size],tags:{highway:'tertiary'}})}
const g=(relations=[],ws=ways)=>buildSourceRoadGraph({dataset,snapshot,boxes:[[48.9,0,49.15,.3]],nodes,ways:ws,relations});
const opt={root:1,minKm:11.85,maxKm:12.15,targetKm:12,maxWork:2000000};
function verify(graph,c,range=opt){
 const es=c.edges;assert.equal(es[0].from,1);assert.equal(es.at(-1).to,1);assert.equal(new Set(es.map(e=>e.from)).size,es.length);
 let d=0;for(let i=0;i<es.length;i++){const a=es[i],b=es[(i+1)%es.length];assert.notEqual(a.from,b.to);assert.ok(graph.transition(a,b));d+=metres(graph.nodes.get(a.from),graph.nodes.get(a.to))}
 assert.ok(Math.abs(d/1000-c.distanceKm)<1e-8);assert.ok(c.distanceKm>=range.minKm&&c.distanceKm<=range.maxKm);assert.equal(c.activationAuthorized,false)
}
test('targeted departure search finds requested length when original heuristic finds no rooted cycle',()=>{const graph=g(),prior=generateLoopsV4(graph,opt);assert.equal(prior.candidates.length,0);const r=generateLoopsV4(graph,{...opt,rootWaypoints:true});assert.ok(r.candidates.length>=2);assert.ok(r.summary.waypointSearch.returnSearches>0);for(const c of r.candidates)verify(graph,c);assert.equal(r.summary.exhaustive,false)});
test('departure extension uses waypoint recovery by default and original search remains available',()=>{const graph=g(),{root,...options}=opt;assert.equal(generateDepartureLoopsV4(graph,{...options,departureNode:root,rootWaypoints:false}).candidates.length,0);const r=generateDepartureLoopsV4(graph,{...options,departureNode:root});assert.ok(r.candidates.length>=2);for(const c of r.candidates)verify(graph,c)});
test('rooted alternative respects actual forbidden closing transition and one-way directions',()=>{const base=g(),r=generateLoopsV4(base,{...opt,rootWaypoints:true}),e=r.candidates[0].edges,first=e[0],last=e.at(-1);const relation={type:'relation',id:1000,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:last.wayId,role:'from'},{type:'node',ref:1,role:'via'},{type:'way',ref:first.wayId,role:'to'}]};const graph=g([relation]);assert.equal(graph.transition(last,first),false);const later=generateLoopsV4(graph,{...opt,rootWaypoints:true});assert.ok(later.summary.waypointSearch.returnSearches>0);for(const c of later.candidates)verify(graph,c);const wider={...opt,minKm:8,maxKm:16};const available=generateLoopsV4(graph,{...wider,rootWaypoints:true});assert.ok(available.candidates.length);for(const c of available.candidates)verify(graph,c,wider);
 const directed=g([],ways.map(w=>w.nodes.includes(1)?{...w,tags:{...w.tags,oneway:'yes'}}:w));assert.equal(generateLoopsV4(directed,{...opt,rootWaypoints:true}).candidates.length,0)
});
test('bounded waypoint recovery is not exhaustive and interruption returns no route',()=>{const graph=g();const r=generateLoopsV4(graph,{...opt,maxWork:1500,rootWaypoints:true});assert.equal(r.summary.limited,true);assert.equal(r.summary.exhaustive,false);assert.equal(generateLoopsV4(graph,{...opt,rootWaypoints:true,signal:{aborted:true}}).candidates.length,0)});

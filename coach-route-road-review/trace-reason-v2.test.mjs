import test from 'node:test';import assert from 'node:assert/strict';
import {buildIndex} from './view.mjs';
import {buildSourceAudit,packExclusions} from './source-coverage-v1.mjs';
import {traceReasons,combineReasonReports,sourceEvidenceForPacks} from './trace-reason-v2.mjs';
const a={lat:49,lon:.1},b={lat:49.001,lon:.1},c={lat:49.002,lon:.1},box=[48.99,.09,49.01,.11];
const p=(lat,lon)=>({lat,lon});
const feature=(id,points,tags={})=>({properties:{osm_id:String(id),all_tags:{highway:'residential',...tags}},geometry:{type:'LineString',coordinates:points.map(p=>[p.lon,p.lat])}});
const graph=(nodes=[],edges=[])=>({nodes:new Map(nodes.map((p,i)=>[i+1,p])),edges,routingAuthorized:false,routeGuidanceActive:false});
const bidirectional=(a,b,id)=>[{from:a,to:b,wayId:id},{from:b,to:a,wayId:id}];
const route=(features,g,segments,pack=null)=>traceReasons(buildSourceAudit(features,g,[box],pack),buildIndex(g),segments,[box]);
const close=(a,b)=>Math.abs(a-b)<1e-6;
test('adjacent retained segments of one way are not false ambiguity at their shared vertex',()=>{
 const g=graph([a,b,c],[...bidirectional(1,2,1),...bidirectional(2,3,1)]);
 const r=route([feature(1,[a,b,c],{surface:'asphalt'})],g,[[a,b,c]]);
 assert.ok(close(r.lengthsM['retained-near-single-chain'],r.lengthM));assert.equal(r.roadIdentityProven,false);assert.equal(r.navigationAuthorized,false);
});
test('parallel excluded source way prevents optimistic retained attribution',()=>{
 const g=graph([a,b],bidirectional(1,2,1));const parallel=[p(a.lat,.10003),p(b.lat,.10003)];
 const r=route([feature(1,[a,b],{surface:'asphalt'}),feature(2,parallel)],g,[[a,b]]);
 assert.ok(close(r.lengthsM['source-ambiguous-with-retained'],r.lengthM));assert.equal(r.lengthsM['retained-near-single-chain'],undefined);
});
test('geometrically disconnected pieces of a same way remain ambiguous',()=>{
 const g=graph();const r=route([feature(1,[a,b]),feature(1,[p(a.lat,.10003),p(b.lat,.10003)])],g,[[a,b]]);
 assert.ok(close(r.lengthsM['source-ambiguous-no-retained'],r.lengthM));
});
test('unique nearby excluded or eligible-but-missing way does not invent a reason',()=>{
 const g=graph(),r=route([feature(1,[a,b])],g,[[a,b]]);
 assert.ok(close(r.lengthsM['tag:uncertain-noncycleway-excluded'],r.lengthM));assert.equal(r.filterReasonProven,false);
 const t=route([feature(2,[a,b],{surface:'asphalt'})],g,[[a,b]]);assert.ok(close(t.lengthsM['eligible-tag-not-retained'],t.lengthM));
});
test('direction restriction distinct from merely crossing a perpendicular axis',()=>{
 const g=graph([a,b],[{from:1,to:2,wayId:1}]);const f=feature(1,[a,b],{surface:'asphalt',oneway:'yes'});
 const wrong=route([f],g,[[b,a]]);assert.ok(close(wrong.lengthsM['source-direction-mismatch'],wrong.lengthM));
 const horizontal=[p(a.lat,.0999),p(a.lat,.1001)],cross=route([f],g,[horizontal]);
 assert.ok(cross.lengthsM['source-heading-uncertain']>0);assert.equal(cross.lengthsM['source-direction-mismatch'],undefined);
});
test('exact source/graph segment corroboration required; unrelated retained candidate not a known rejection',()=>{
 const g=graph([a,b],bidirectional(1,2,11));const r=route([feature(12,[a,b])],g,[[a,b]]);assert.ok(close(r.lengthsM['retained-source-unmatched'],r.lengthM));
 const absent=route([],g,[[a,b]]);assert.ok(close(absent.lengthsM['retained-source-unmatched'],absent.lengthM));
});
test('pack restriction evidenced for candidate; not same as eligible way omitted from pack',()=>{
 const pack=packExclusions([{bbox:box,elements:[{...a,id:1,type:'node',tags:{}},{...b,id:2,type:'node',tags:{}},{id:1,type:'way',nodes:[1,2],tags:{highway:'residential',surface:'asphalt'}},{id:99,type:'relation',tags:{type:'restriction'},members:[{type:'way',ref:1}]}]}]);
 const g=graph(),r=route([feature(1,[a,b],{surface:'asphalt'})],g,[[a,b]],pack);assert.ok(close(r.lengthsM['pack-restriction'],r.lengthM));
 const t=route([feature(2,[a,b],{surface:'asphalt'})],g,[[a,b]],pack);assert.ok(close(t.lengthsM['eligible-not-in-pack'],t.lengthM));
});
test('gap and box coverage separated; weighted aggregation does not invent omitted length',()=>{
 const g=graph(),r=route([],g,[[a,b,p(49.009,.1)],[p(49,.2),p(49.001,.2)]]);
 assert.ok(r.excludedGapM>250);assert.equal(r.gapPairs,1);assert.ok(r.lengthsM.outside>100);const sum=combineReasonReports([r,r]);assert.ok(close(sum.lengthM,2*r.lengthM));assert.ok(close(sum.excludedGapM,2*r.excludedGapM));assert.equal(sum.roadIdentityProven,false);
 assert.throws(()=>combineReasonReports([{...r,lengthsM:{outside:1}}]),/LONGUEUR/);
});
test('source revision and highway scope must be explicitly consistent',()=>{
 assert.throws(()=>sourceEvidenceForPacks([],[],{originalPbfSha:'a'.repeat(64)}),/SOURCE-REVISION/);
 const packs=[{dataset:'osm-'+'a'.repeat(64),profile:'road-exclusion-v3'}];assert.throws(()=>sourceEvidenceForPacks([{properties:{all_tags:{railway:'rail'}}}],packs,{originalPbfSha:'a'.repeat(64)}),/SOURCE-HIGHWAY/);
});

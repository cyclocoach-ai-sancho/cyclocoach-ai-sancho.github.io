import test from 'node:test';import assert from 'node:assert/strict';
import {resolveAmbiguousRuns,observeAmbiguity,ambiguityPolicy} from './ambiguity-continuity-v1.mjs';
import {buildHistoryIndex} from './historical-practicability-v1.mjs';
const arc=(way,from,to,opts={})=>({way,from,to,allowed:true,conflict:false,gap:1,angle:0,heading:0,...opts});
const unique=(...candidates)=>({status:'UNIQUE-SOURCE-CHAIN',lengthM:5,candidates,category:null});
const amb=(...candidates)=>({status:'AMBIGUOUS',lengthM:5,candidates,category:'MULTIWAY-CLOSE-HEADING'});
const scenario=()=>[unique(arc(1,'a','b')),amb(arc(1,'b','c'),arc(2,'x','y',{gap:6,angle:20})),unique(arc(1,'c','d'))];
test('two same-way anchors, directed topology and cap/distance margins give a suggestion, not identity',()=>{
 const r=resolveAmbiguousRuns(scenario());assert.equal(r.suggestedM,5);assert.equal(r.byOutcome['CONTINUITY-AND-CAP-DISTANCE'],5);assert.equal(r.roadIdentityProven,false);assert.equal(r.navigationAuthorized,false);assert.equal(r.activationAuthorized,false);
});
test('continuity alone is explicitly separated from cap/distance support',()=>{
 const a=scenario();a[1].candidates[1].gap=1;const r=resolveAmbiguousRuns(a);assert.equal(r.byOutcome['CONTINUITY-CANDIDATE'],5);
});
test('different anchor ways, no anchor, long runs and missing observations stay unresolved',()=>{
 const a=scenario();a[2]=unique(arc(2,'y','z'));assert.equal(resolveAmbiguousRuns(a).byOutcome['ANCHORS-DIFFER'],5);
 const b=scenario();b.splice(2,0,null);assert.equal(resolveAmbiguousRuns(b).byOutcome['ANCHOR-MISSING'],5);
 const c=scenario();c[1].lengthM=ambiguityPolicy.maxRunM+1;assert.equal(resolveAmbiguousRuns(c).byOutcome['RUN-TOO-LONG'],61);
});
test('disconnected or prohibited transitions cannot be resolved',()=>{
 const a=scenario();a[1].candidates[0].from='z';assert.equal(resolveAmbiguousRuns(a).byOutcome['NO-CONTINUOUS-DIRECTED-CHAIN'],5);
 assert.equal(resolveAmbiguousRuns(scenario(),{transition:()=>false}).byOutcome['NO-CONTINUOUS-DIRECTED-CHAIN'],5);
 const b=scenario();b[1].candidates[0].allowed=false;assert.equal(resolveAmbiguousRuns(b).byOutcome['NO-CONTINUOUS-DIRECTED-CHAIN'],5);
});
test('source conflicts and same-way complex ambiguity cannot promote a candidate',()=>{for(const category of ['CONFLICT','SAME-WAY-COMPLEX','TOO-MANY']){const a=scenario();a[1].category=category;const r=resolveAmbiguousRuns(a);assert.equal(r.unresolvedM,5);assert.equal(r.byOutcome['SOURCE-OR-CHAIN-CONFLICT'],5)}});
test('only ambiguity contributes to the denominator; unknown stays unknown',()=>{
 const a=[...scenario(),null,{status:'NO-SOURCE-CANDIDATE',lengthM:5,candidates:[]}];const r=resolveAmbiguousRuns(a);assert.equal(r.baselineAmbiguousM,5);assert.equal(r.suggestedM+r.unresolvedM,5);assert.equal(Object.values(r.joint).reduce((a,b)=>a+b),5);
});
test('real candidate extraction distinguishes parallel source ways; unique source remains unchanged',()=>{
 const dataset='osm-'+'a'.repeat(64),e=(way,y)=>({key:'e'+way,dataset,wayId:way,a:[0,y],b:[20,y],len:20,reason:'hard-surface-candidate',highway:'residential',surface:'asphalt',allowedDirection:'both',direction:'both'});
 const a=observeAmbiguity(buildHistoryIndex([e(1,0),e(2,3)]),{a:[5,0],b:[10,0]});assert.equal(a.status,'AMBIGUOUS');assert.equal(a.category,'MULTIWAY-CLOSE-HEADING');assert.equal(a.candidates.length,2);
 const b=observeAmbiguity(buildHistoryIndex([e(1,0)]),{a:[5,0],b:[10,0]});assert.equal(b.status,'UNIQUE-SOURCE-CHAIN');
});
test('graph-only distinct anchors can resolve a unique feasible way sequence; forbidden alternatives do not pass',()=>{
 const a=[unique(arc(1,'a','b')),amb(arc(1,'b','c'),arc(3,'b','e')),unique(arc(2,'c','d'))];
 assert.equal(resolveAmbiguousRuns(a).suggestedM,0);assert.equal(resolveAmbiguousRuns(a,{transition:()=>true}).byOutcome['CONTINUITY-GRAPH-TRANSITIONS'],5);
 assert.equal(resolveAmbiguousRuns(a,{transition:()=>false}).suggestedM,0);
 a[1].candidates.push(arc(4,'b','c'));assert.equal(resolveAmbiguousRuns(a,{transition:()=>true}).suggestedM,0);
});
test('optional local observer emits proposed ways without changing baseline aggregate or promoting identity',()=>{
 const a=scenario(),runs=[],baseline=resolveAmbiguousRuns(a),withObserver=resolveAmbiguousRuns(a,{onRun:r=>runs.push(r)});
 assert.deepEqual(withObserver,baseline);assert.equal(runs.length,1);assert.deepEqual(runs[0].suggestedWays,[1]);assert.equal(runs[0].start,1);assert.equal(runs[0].end,2);assert.equal(runs[0].roadIdentityProven,false);
 const b=[unique(arc(1,'a','b')),amb(arc(4,'b','c'),arc(3,'b','e')),amb(arc(5,'c','d'),arc(6,'q','r')),unique(arc(2,'d','f'))];
 const graphRuns=[];assert.equal(resolveAmbiguousRuns(b,{transition:()=>true,onRun:r=>graphRuns.push(r)}).suggestedM,10);
 assert.deepEqual(graphRuns[0].suggestedWays,[4,5]);assert.equal(graphRuns[0].outcome,'CONTINUITY-GRAPH-TRANSITIONS');
 const refused=[];resolveAmbiguousRuns(b,{transition:()=>false,onRun:r=>refused.push(r)});assert.equal(refused[0].suggestedWays,null);
});

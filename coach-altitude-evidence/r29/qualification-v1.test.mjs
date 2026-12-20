import test from 'node:test';
import assert from 'node:assert/strict';
import {criteria,protocolDigest,pointPlanDigest,screenPoints,windowScreen} from './qualification-v1.mjs';
import {digestPlan} from '../qualification-audit.mjs';
const grades=[-3,0,1.5,3.5,5.5,7.5,9.5,12],H=x=>x.repeat(64),angle=x=>Math.atan(x/100)*180/Math.PI;
function fixture(){
 const plan={schema:'CCAI-R29-point-plan-v1',protocolDigest,frozenAt:1,sites:grades.flatMap((g,band)=>Array.from({length:3},(_,i)=>({id:'s'+band+'_'+i,section:'r'+band+'_'+i,provisionalBand:band,direction:i===1?'reverse':'forward'})))};plan.digest=pointPlanDigest(plan);
 const reference={protocolDigest,planDigest:plan.digest,sourceKind:'digital-inclinometer',sourceDigests:[H('a')],independentReview:true,frozenAt:2,revealedAt:4,rows:plan.sites.map(s=>({...s,roadSurface:true,calibrationVerified:true,alignmentVerified:true,review:'ROAD-REFERENCE-REVIEWED',anglesDeg:Array(3).fill(angle(grades[s.provisionalBand])),instrumentBoundDeg:.02}))};
 const candidates=['mnt','fit-barometric'].map((sourceKind,i)=>({sourceKind,barometricProvenanceReviewed:true,protocolDigest,planDigest:plan.digest,sourceDigests:[H(i?'c':'b')],frozenAt:3,rows:plan.sites.map(s=>({...s,supportComparable:true,grade:grades[s.provisionalBand]+(i?.2:-.1)}))}));
 return {plan,reference,candidates}
}
test('frozen protocol bytes and 24 distinct sites across 8 classes, separate sources, no activation',()=>{
 assert.equal(protocolDigest,'98e99c69a38abdf7b52a2363765799f55bbac0e402143bdd86c8f420775d7720'); const f=fixture(),r=screenPoints(f.plan,f.reference,f.candidates);
 assert.equal(r.referenceAvailable,24);assert.equal(r.scale,'LOCAL-POINT-ONLY');assert.equal(r.sources.length,2);
 for(const [i,s] of r.sources.entries())for(const b of s.bands){assert.equal(b.paired,3);assert.ok(Math.abs(b.bias-(i?.2:-.1))<1e-8)}
 assert.equal(r.qualified,false);assert.equal(r.cadenceTarget,null)
});
test('freeze, identity, independence, reference uncertainty, incomparable footprint, missing records',()=>{
 const f=fixture();f.reference.rows[0].instrumentBoundDeg=1;f.reference.rows[1].roadSurface=false;f.candidates[0].rows[2].supportComparable=false;const r=screenPoints(f.plan,f.reference,f.candidates);
 assert.equal(r.referenceAvailable,23);assert.equal(r.ambiguousReference,1);assert.equal(r.sources[0].bands[0].paired,0);assert.equal(r.sources[0].bands[0].bias,null);
 for(const op of [x=>x.plan.sites[0].section='changed',x=>{x.plan.sites[0].section=x.plan.sites[1].section;x.plan.digest=pointPlanDigest(x.plan)},x=>x.candidates[0].frozenAt=4,x=>x.candidates[0].sourceDigests=x.reference.sourceDigests,x=>x.candidates[0].rows[0].direction='reverse']){const y=fixture();op(y);assert.throws(()=>screenPoints(y.plan,y.reference,y.candidates))}
});
test('40/100m evaluated independently with frozen plan; insufficient support fails even perfect agreement; numeric results preserved',()=>{
 const windows=[40,100].flatMap(spanM=>grades.flatMap((g,band)=>Array.from({length:3},(_,i)=>({id:'w'+spanM+'_'+band+'_'+i,section:'sec'+band+'_'+i,direction:'forward',spanM,startM:0}))));
 const plan={schema:'CCAI-grade-plan-v1',protocolDigest,frozenAt:1,windows};plan.digest=digestPlan(plan);
 const reference={schema:'CCAI-grade-reference-v1',protocolDigest,planDigest:plan.digest,sourceDigests:[H('a')],sourceFamily:'survey',frozenAt:2,revealedAt:4,sourceKind:'independent-road-survey',independentReview:true,rows:windows.map(w=>({...w,review:'ROAD-REFERENCE-REVIEWED',roadSurface:true,datumVerified:true,alignmentVerified:true,zStartM:100,zEndM:100+w.spanM*grades[Number(w.section[3])]/100,deltaZBoundM:.005,distanceBoundM:.005}))};
 const candidate={schema:'CCAI-grade-candidate-v1',protocolDigest,planDigest:plan.digest,sourceDigests:[H('b')],sourceFamily:'mnt',frozenAt:3,rows:windows.map(w=>({...w,status:'candidate',grade:grades[Number(w.section[3])] }))};
 const r=windowScreen(plan,reference,candidate);assert.equal(r.passesPilot,true);assert.equal(r.qualified,false);assert.equal(r.independenceProven,false);
 candidate.rows.pop();const q=windowScreen(plan,reference,candidate);assert.equal(q.passesPilot,false);assert.equal(q.scales[1].bands[7].paired,2);assert.equal(q.scales[1].bands[7].passesPilot,false);
 plan.windows[0].startM=1;assert.throws(()=>windowScreen(plan,reference,candidate),/EMPREINTE/)
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from './qualification-v1.mjs';
const H=c=>c.repeat(64);
function fixture(){
 const plan={schema:'CCAI-grade-plan-v1',digest:H('a'),frozenAt:1,windows:[{id:'A',section:'S1',direction:'forward',startM:0,spanM:40},{id:'B',section:'S1',direction:'forward',startM:40,spanM:40},{id:'C',section:'S2',direction:'reverse',startM:0,spanM:100}]};
 const reference={schema:'CCAI-grade-reference-v1',planDigest:plan.digest,sourceDigests:[H('b')],sourceFamily:'survey',frozenAt:2,revealedAt:4,independentReview:true,sourceKind:'independent-road-survey',rows:plan.windows.map(w=>({...w,review:'ROAD-REFERENCE-REVIEWED',roadSurface:true,datumVerified:true,alignmentVerified:true,zStartM:100,zEndM:100+w.spanM*.06,deltaZBoundM:.02,distanceBoundM:.02}))};
 const candidate={schema:'CCAI-grade-candidate-v1',planDigest:plan.digest,sourceDigests:[H('c')],sourceFamily:'history',frozenAt:3,rows:plan.windows.map((w,i)=>({...w,status:'candidate',grade:[5,8,6][i]}))};return {plan,reference,candidate};
}
const go=x=>evaluate(x.plan,x.reference,x.candidate);
test('signed bias, absolute median, P90 and independent reference interval by scale',()=>{let x=go(fixture()),a=x.scales[0],b=x.scales[1];assert.equal(a.paired,2);assert.ok(Math.abs(a.meanSignedError-.5)<1e-8);assert.ok(Math.abs(a.medianAbsoluteError-1.5)<1e-8);assert.ok(Math.abs(a.p90AbsoluteError-2)<1e-8);assert.ok(a.p90WorstReferenceIntervalError>a.p90AbsoluteError);assert.equal(b.paired,1);assert.equal(b.directions[1].paired,1);assert.equal(x.qualified,false);assert.equal(x.target,null);assert.equal(x.independenceProven,false)});
test('missing reference or candidate remains unknown, no imputation',()=>{let f=fixture();f.reference.rows[0].roadSurface=false;f.candidate.rows.pop();let x=go(f);assert.equal(x.scales[0].referenceAvailable,1);assert.equal(x.scales[0].pairCoveragePlan,.5);assert.equal(x.scales[1].paired,0);assert.equal(x.scales[1].p90AbsoluteError,null);assert.equal(x.scales[1].candidateAvailable,0)});
test('uncertain class excluded from class agreement but retained for numeric error',()=>{let f=fixture();f.reference.rows[0].zEndM=102.6;f.reference.rows[0].deltaZBoundM=.2;let x=go(f).scales[0];assert.equal(x.ambiguousReferences,1);assert.equal(x.paired,2);assert.equal(x.referenceBandAmbiguous,1);assert.equal(x.referenceBandClassifiable,1)});
test('same data lineage, revealed before freeze or map-only source rejected',()=>{for(const modify of [f=>f.candidate.sourceDigests=f.reference.sourceDigests, f=>f.candidate.sourceFamily=f.reference.sourceFamily, f=>f.candidate.frozenAt=f.reference.revealedAt,f=>f.reference.sourceKind='terrain-raster']){let f=fixture();modify(f);assert.throws(()=>go(f))}});
test('reject altered direction, scale, duplicate IDs, overlap and unknown ID',()=>{for(const modify of [f=>f.candidate.rows[0].direction='reverse',f=>f.candidate.rows[0].spanM=100,f=>f.reference.rows.push({...f.reference.rows[0]}),f=>f.plan.windows[1].startM=20,f=>f.candidate.rows[0].id='X']){let f=fixture();modify(f);assert.throws(()=>go(f))}});
test('missing datum, uncertainty or bad candidate rejected per observation',()=>{let f=fixture();f.reference.rows[0].datumVerified=false;f.reference.rows[1].deltaZBoundM=null;f.candidate.rows[2].grade=99;let x=go(f);assert.equal(x.scales[0].referenceAvailable,0);assert.equal(x.scales[1].candidateAvailable,0);assert.equal(x.scales[1].paired,0);assert.equal(x.voiceAllowed,false)});
test('local CLI verifies the plan content hash and rejects altered windows',async()=>{
 const {audit,digestPlan}=await import('./qualification-audit.mjs'),{mkdtemp,writeFile,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const f=fixture(),d=await mkdtemp(join(tmpdir(),'ccai-grade-'));try{
 f.plan.digest=digestPlan(f.plan);f.reference.planDigest=f.candidate.planDigest=f.plan.digest;
 const paths=['plan','reference','candidate'].map(k=>join(d,k+'.json'));
 for(const [i,k] of ['plan','reference','candidate'].entries())await writeFile(paths[i],JSON.stringify(f[k]));
 const r=await audit(paths);assert.ok(r.planDigestChecked);assert.equal(r.qualified,false);assert.equal(r.scales[0].paired,2);assert.equal(r.inputDigests.plan.length,64);
 f.plan.windows[0].startM=1;await writeFile(paths[0],JSON.stringify(f.plan));await assert.rejects(audit(paths),/EMPREINTE-PLAN/);
 }finally{await rm(d,{recursive:true,force:true})}
});

import test from 'node:test';import assert from 'node:assert/strict';import {addendumDigest,freezePlan,reviewCalibration,reviewPoints} from './point-bidirectional-v1.mjs';
const hash=x=>x.repeat(64),grade=[-3,0,1.5,3.5,5.5,7.5,9.5,12],angle=g=>Math.atan(g/100)*180/Math.PI;
const cal=()=>({instrumentRef:'i1',beforeAt:2,afterAt:10,instrumentBoundDeg:.02,before:{levelSurfaceVerified:true,forward:[.01,0,-.01],reverse:[0,0,0]},after:{levelSurfaceVerified:true,forward:[0,0,0],reverse:[0,0,0]}});
function fixture(){
 const plan=freezePlan(grade.flatMap((g,band)=>Array.from({length:3},(_,i)=>({id:'s'+band+i,section:'r'+band+i,locationDigest:(band*3+i).toString(16).padStart(64,'0'),provisionalBand:band,canonicalDirection:'forward',safeStationaryOffTraffic:true,bridge:false,deepCut:false,denseCover:false}))),1);
 const reference={planDigest:plan.digest,addendumDigest,sourceKind:'digital-inclinometer',sourceDigests:[hash('a')],independentReview:true,frozenAt:11,revealedAt:15,calibrations:[cal()],rows:plan.sites.map(s=>({id:s.id,locationDigest:s.locationDigest,canonicalDirection:s.canonicalDirection,instrumentRef:'i1',measuredAt:5,roadSurface:true,sameSupportVerified:true,alignmentVerified:true,safeStationaryOffTraffic:true,forward:Array(3).fill(angle(grade[s.provisionalBand])),reverse:Array(3).fill(-angle(grade[s.provisionalBand]))}))};
 const candidates=['mnt','fit-barometric'].map((sourceKind,i)=>({sourceKind,sourceDigests:[hash(i?'c':'b')],planDigest:plan.digest,addendumDigest,barometricProvenanceReviewed:true,frozenAt:12,rows:plan.sites.map(s=>({id:s.id,locationDigest:s.locationDigest,canonicalDirection:s.canonicalDirection,forward:{supportComparable:true,grade:grade[s.provisionalBand]+.1},reverse:{supportComparable:true,grade:-grade[s.provisionalBand]-.1}}))}));
 return {plan,reference,candidates};
}
test('frozen addendum: 24 sites, 3 measurements in both directions, separate source biases',()=>{
 assert.equal(addendumDigest,'2498a772918ec6ec4dbbacf1044023df16103a77d7cfc573215749866076ea3d');
 const f=fixture(),r=reviewPoints(f.plan,f.reference,f.candidates);assert.equal(r.referenceAvailable,24);assert.deepEqual(r.distinctReferenceSitesPerCanonicalBand,Array(8).fill(3));assert.equal(r.sources.length,2);
 for(const s of r.sources){assert.equal(s.directions[0].paired,24);assert.ok(Math.abs(s.directions[0].bias-.1)<1e-10);assert.ok(Math.abs(s.directions[1].bias+.1)<1e-10)}
 assert.equal(r.windowGradeQualified,false);assert.equal(r.qualified,false);assert.equal(r.activationAuthorized,false);assert.equal(r.cadenceTarget,null);
});
test('unsafe sites or landmarks, duplicate section/location and uneven planned bands fail before measurement',()=>{
 for(const change of [s=>s[0].bridge=true,s=>s[0].deepCut=true,s=>s[0].denseCover=true,s=>s[0].safeStationaryOffTraffic=false,s=>s[0].provisionalBand=1,s=>s[0].locationDigest=s[1].locationDigest]){const f=fixture();change(f.plan.sites);assert.throws(()=>freezePlan(f.plan.sites,1))}
});
test('flat reversed calibration before and after is mandatory, report rejects invalid batch without inventing results',()=>{
 const f=fixture();f.reference.calibrations[0].after.reverse[0]=.11;assert.equal(reviewCalibration(f.reference.calibrations[0]).valid,false);const r=reviewPoints(f.plan,f.reference,f.candidates);assert.equal(r.referenceAvailable,0);assert.equal(r.rejected.CALIBRATION,24);assert.equal(r.sources[0].directions[0].bias,null)
});
test('direction disagreement, missing readings, support misalignment and reference uncertainty separately rejected or ambiguous',()=>{
 const f=fixture();f.reference.rows[0].reverse=[0,0,0];f.reference.rows[1].reverse.pop();f.reference.rows[2].sameSupportVerified=false;f.reference.rows[3].forward=[.27,.28,.29];f.reference.rows[3].reverse=[-.27,-.28,-.29];const r=reviewPoints(f.plan,f.reference,f.candidates);assert.equal(r.rejected['DIRECTION-DISAGREEMENT'],1);assert.equal(r.rejected['SUPPORT-OR-READINGS'],2);assert.equal(r.referenceAvailable,21);assert.equal(r.ambiguousReference,1)
});
test('candidate freeze before reveal, exact location, independent source and barometric provenance',()=>{
 for(const change of [f=>f.plan.sites[0].section='changed',f=>f.candidates[0].frozenAt=15,f=>f.candidates[0].sourceDigests=f.reference.sourceDigests,f=>f.candidates[1].barometricProvenanceReviewed=false,f=>f.candidates[0].rows[0].locationDigest=hash('f')]){const f=fixture();change(f);assert.throws(()=>reviewPoints(f.plan,f.reference,f.candidates))}
});

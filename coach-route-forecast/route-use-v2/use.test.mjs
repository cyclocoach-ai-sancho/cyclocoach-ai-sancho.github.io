import test from 'node:test';
import assert from 'node:assert/strict';
import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {readGPXEvents,inspectGPXInventory} from '../long-distance/gpx-stream-v1.mjs';
import {summarizeRouteProfile,exactAltitudeOverlay} from './profile.mjs';
import {reviewRouteUse,reviewCombinedTraining,modes} from './use.mjs';
const origin=forward(48,2);
const loc=(m,ele)=>({...inverse(origin[0]+m,origin[1]),ele});
const trace=(grade=1.5,n=21)=>({type:'trace',segments:[Array.from({length:n},(_,i)=>loc(i*100,grade===null?null:100+i*grade))]});
const p=(item,options={})=>summarizeRouteProfile(item,{source:'imported',...options});
const cand=(id,item,source='imported',more={})=>({id,item,source,...more});
const plan=(extra=[])=>({source:'COACH-PLAN',id:'fixture',revision:'v1',objective:'reference-profile',referenceSpeedKmh:20,criteria:[{metric:'distanceM',min:1900,max:2100},{metric:'estimatedMinutes',min:5,max:7},{metric:'ascentM',min:20,max:40},...extra]});
const near=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,`${x} vs ${y}`);
const nonActive=x=>{assert.equal(x.trainingValidated,false);assert.equal(x.navigationAuthorized,false);assert.equal(x.activationAuthorized,false);assert.equal(x.cadenceTarget,null)};
test('four explicit modes, independent of activation',()=>assert.deepEqual(modes,['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS']));
test('imported +1.5% is a climb even without an Ascension card; full altitude and distance, immutable input',()=>{
 const t=trace(),copy=structuredClone(t),r=p(t);assert.equal(r.status,'PROFILE-COMPLETE');near(r.distanceM,2000);near(r.altitudeCoverage,1);near(r.slopeCoverage,1);near(r.ascentM,30);near(r.descentM,0);near(r.bands[2].fraction,1);near(r.bands[1].fraction,0);assert.equal(r.climbCandidates,0);assert.equal(r.gradeQualified,false);assert.deepEqual(t,copy);nonActive(r)
});
test('descent -1.5%, exact zero and signed near-zero remain distinct',()=>{
 const d=p(trace(-1.5)),f=p(trace(0)),q=p(trace(.6)),n=p(trace(-.6));near(d.descentM,30);near(d.bands[0].fraction,1);near(f.neutral.exactZeroM,2000);near(q.neutral.underOnePositiveM,2000);near(n.neutral.underOneNegativeM,2000);near(q.bands[2].fraction,0);near(n.bands[0].fraction,0)
});
test('missing altitude means unknown, never flat or zero gain/loss',()=>{const r=p(trace(null));assert.equal(r.status,'PROFILE-ABSENT');assert.equal(r.ascentM,null);assert.equal(r.descentM,null);assert.equal(r.altitudeCoverage,0);near(r.bands[8].fraction,1);near(r.bands[1].fraction,0);assert.equal(r.automaticElevationRecoveryAvailable,false)});
test('partial profile retains known measurements but missing totals and intervals',()=>{const t=trace();t.segments[0][10].ele=null;const r=p(t);assert.equal(r.status,'PROFILE-PARTIAL');assert.ok(r.altitudeCoverage>.8&&r.altitudeCoverage<1);assert.equal(r.ascentM,null);near(r.observedAscentM,27);assert.ok(r.bands[8].fraction>.09);assert.equal(r.descentM,null)});
test('spikes and conflicting duplicate altitude do not produce a verified flat profile',()=>{const t=trace();t.segments[0][10].ele=9999;assert.equal(p(t).status,'PROFILE-PARTIAL');const c=trace();c.segments[0].splice(8,0,{...c.segments[0][7],ele:500});assert.equal(p(c).profileStatus,'CONFLICT');assert.equal(p(c).ascentM,null)});
test('short, open track does not require the R32N navigation index or a 1 km minimum',()=>{const r=p(trace(1.5,5));near(r.distanceM,400);near(r.ascentM,6);assert.equal(r.status,'PROFILE-COMPLETE');nonActive(r)});
test('separated segments are not connected, and sparse route waypoints are explicitly review-only',()=>{
 const t=trace();t.segments=[t.segments[0].slice(0,8),t.segments[0].slice(13)];const r=p(t);near(r.distanceM,1400);assert.equal(r.geometryReview,true);assert.equal(r.segmentCount,2);assert.equal(r.ascentM,null);near(r.observedAscentM,21);
 const s={type:'itineraire',segments:[[loc(0,100),loc(1000,130)]]},z=p(s);assert.equal(z.geometryReview,true);near(z.sparseEdgeDistanceM,1000);assert.equal(z.altitudeCoverage,0);near(z.bands[8].fraction,1)
});
test('worldwide descriptive fallback without pretending to use Lambert or verified road geometry',()=>{const t={type:'trace',segments:[Array.from({length:15},(_,i)=>({lat:16.2,lon:-61.5+i*.0008,ele:20+i}))]};const r=p(t);assert.equal(r.distanceBasis,'GPX-Spherical-Geodesic-Descriptive-v1');assert.equal(r.status,'PROFILE-COMPLETE');near(r.ascentM,14);nonActive(r)});
test('real GPX byte stream read locally: track elevations, chosen original bytes unchanged',async()=>{
 const t=trace(),xml='<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'+t.segments[0].map(o=>'<trkpt lat="'+o.lat+'" lon="'+o.lon+'"><ele>'+o.ele+'</ele></trkpt>').join('')+'</trkseg></trk></gpx>',b=new Blob([xml]);assert.deepEqual(await inspectGPXInventory(b),{tracks:1,routes:0});const out={type:'trace',segments:[]};for await(const {segmentStart,...point} of readGPXEvents(b,{selection:'track-0'})){if(segmentStart)out.segments.push([]);out.segments.at(-1).push(point)}near(p(out).ascentM,30);assert.equal(await b.text(),xml)
});
test('exact explicit overlay enriched separately and generated unproven ele is not used',()=>{
 const base=trace(null),z=trace(),original=structuredClone(base);
 assert.equal(p(z,{source:'generated'}).status,'PROFILE-ABSENT');
 assert.throws(()=>exactAltitudeOverlay(base,z),/CONSENTEMENT/);
 const r=p(base,{source:'generated',overlay:z,explicitOverlay:true});assert.equal(r.source,'GPX-EXACT-OVERLAY');assert.equal(r.overlayStatus,'USED');near(r.ascentM,30);assert.deepEqual(base,original);assert.equal(r.roadElevationProven,false)
});
test('overlay shifted or reversed, not improved, and absent consent are refused or kept separate',()=>{
 const base=trace(null),other=trace();other.segments[0][5].lat+=.00001;assert.throws(()=>exactAltitudeOverlay(base,other,{explicit:true}),/GEOMETRIE/);
 assert.equal(p(base,{overlay:other,explicitOverlay:true}).overlayStatus,'REFUSED');
 const rev=trace();rev.segments[0].reverse();assert.equal(p(base,{overlay:rev,explicitOverlay:true}).overlayStatus,'REFUSED');
 assert.equal(p(base,{overlay:trace()}).overlayStatus,'REFUSED');const r=p(trace(),{overlay:trace(3),explicitOverlay:true});assert.equal(r.overlayStatus,'NO-IMPROVEMENT');near(r.ascentM,30)
});
test('generated training without independently provided profile cannot match; explicit exact overlay can match descriptively',()=>{
 const base=cand('g',trace(null),'generated'),x=reviewRouteUse('TRAINING-GENERATED',{candidates:[base],workout:plan()});
 assert.equal(x.selectedId,null);assert.equal(x.rows[0].status,'A-COMPLETER');
 const y=reviewRouteUse('TRAINING-GENERATED',{candidates:[{...base,overlay:trace(),explicitOverlay:true}],workout:plan()});assert.equal(y.selectedId,'g');assert.equal(y.trainingAssessment,'DESCRIPTIVE-MATCH');nonActive(y)
});
test('imported training: compare all valid proposals to the prior plan, malformed candidate cannot silence others',()=>{
 const x=reviewRouteUse('TRAINING-IMPORTED',{candidates:[cand('bad',null),cand('too-steep',trace(5)),cand('good',trace())],workout:plan([{metric:'bandFraction',bands:[2],min:.8}])});
 assert.equal(x.selectedId,'good');assert.deepEqual(x.rows.map(r=>r.status),['TRACE-REVIEW','HORS-OBJECTIF','CONFORME-PROFIL']);nonActive(x)
});
test('prior plan required; incomplete plan and incompatible routes never forced',()=>{
 const c=[cand('a',trace())],empty=reviewRouteUse('TRAINING-IMPORTED',{candidates:c});assert.equal(empty.rows[0].status,'WORKOUT-REQUIRED');assert.equal(empty.trainingAssessment,'PLAN-ABSENT');
 const missing=plan();missing.criteria.pop();assert.equal(reviewRouteUse('TRAINING-IMPORTED',{candidates:c,workout:missing}).selectedId,null);
 const no=reviewRouteUse('TRAINING-IMPORTED',{candidates:[cand('a',trace(-2)),cand('b',trace(5))],workout:plan()});assert.equal(no.trainingAssessment,'NO-MATCH');assert.equal(no.selectedId,null)
});
test('incomplete D+ cannot prove the maximum even with >80% altitude coverage',()=>{
 const t=trace();t.segments[0][10].ele=null;const x=reviewRouteUse('TRAINING-IMPORTED',{candidates:[cand('partial',t)],workout:plan()});const row=x.rows[0],gain=row.checks.find(c=>c.metric==='ascentM');assert.equal(row.status,'A-COMPLETER');assert.equal(gain.status,'UNKNOWN');near(gain.observed.min,27);assert.equal(gain.observed.max,null);assert.equal(x.selectedId,null)
});
test('discontinuous track cannot match an otherwise satisfied sporting profile',()=>{const t=trace();t.segments=[t.segments[0].slice(0,11),t.segments[0].slice(11)];const x=reviewRouteUse('TRAINING-IMPORTED',{candidates:[cand('x',t)],workout:plan()});assert.equal(x.rows[0].status,'GEOMETRY-REVIEW');assert.equal(x.selectedId,null)});
test('D70 mixed-source comparison uses identical scoring, ties never forced',()=>{
 const a=cand('a',trace(1.5)),b=cand('b',trace(null),'generated',{overlay:trace(1.5),explicitOverlay:true});
 const x=reviewCombinedTraining({candidates:[a,b],workout:plan()});assert.deepEqual(x.conformingIds,['a','b']);assert.equal(x.trainingAssessment,'TIE-REVIEW');assert.equal(x.selectedId,null);near(x.rows[0].score,x.rows[1].score);
 const y=reviewCombinedTraining({candidates:[cand('a',trace(1.9)),b],workout:plan()});assert.equal(y.selectedId,'b');nonActive(y)
});
test('free GPX: no workout or sporty validation, descriptive profile even if altitude missing',()=>{
 const x=reviewRouteUse('FREE-GPX',{candidates:[cand('f',trace())]});assert.equal(x.selectedId,'f');assert.equal(x.trainingAssessment,'NOT-APPLICABLE');assert.equal(x.rows[0].profileConforms,null);assert.equal(x.workoutRequired,false);nonActive(x);
 const n=reviewRouteUse('FREE-GPX',{candidates:[cand('f',trace(null))]});assert.equal(n.selectedId,'f');assert.equal(n.rows[0].status,'PROFILE-ABSENT');assert.equal(n.postRideAnalysisRequired,true)
});
test('free GPS: no GPX, no plan, require real activity recorder rather than fabricate an activity',()=>{
 const x=reviewRouteUse('FREE-GPS');assert.equal(x.status,'ACTIVITY-RECORDING-REQUIRED');assert.equal(x.routeRequired,false);assert.equal(x.recordingImplemented,false);assert.equal(x.actualActivityRequired,true);assert.equal(x.postRideAnalysisRequired,true);assert.equal(x.routeGuidanceActive,false);assert.deepEqual(x.rows,[]);nonActive(x)
});
test('mixed incompatible inputs rejected and duplicate candidate IDs never chosen twice',()=>{
 assert.throws(()=>reviewRouteUse('FREE-GPS',{workout:plan()}),/SORTIE-LIBRE/);
 assert.throws(()=>reviewRouteUse('FREE-GPS',{candidates:[cand('a',trace())]}),/SORTIE-LIBRE/);
 assert.throws(()=>reviewRouteUse('FREE-GPX',{candidates:[cand('a',trace())],workout:plan()}),/AUCUN-ENTRAINEMENT/);
 assert.throws(()=>reviewRouteUse('TRAINING-GENERATED',{candidates:[cand('a',trace())],workout:plan()}),/SOURCE/);
 assert.throws(()=>reviewRouteUse('TRAINING-IMPORTED',{candidates:[cand('a',trace()),cand('a',trace())],workout:plan()}),/SOURCE/)
});
test('150 km 60,001 points descriptive profile without an artificial kilometre cap or navigation index',()=>{
 const t={type:'trace',segments:[Array.from({length:60001},(_,i)=>loc(i*2.5,100))]};
 const r=p(t);near(r.distanceM,150000,.001);near(r.altitudeCoverage,1);near(r.neutral.exactZeroM,150000,.001);assert.equal(r.status,'PROFILE-COMPLETE');nonActive(r)
});
test('the matched plan identity and estimated time are explicit, not actual ride measurements',()=>{
 const workout=plan(),x=reviewRouteUse('TRAINING-IMPORTED',{candidates:[cand('a',trace())],workout});
 assert.deepEqual(x.planRef,{id:workout.id,revision:workout.revision,objective:workout.objective});assert.equal(x.rows[0].routeSource,'imported');assert.equal(x.rows[0].checks.find(c=>c.metric==='estimatedMinutes').method,'CONSTANT-REFERENCE-SPEED-ESTIMATE');nonActive(x)
});

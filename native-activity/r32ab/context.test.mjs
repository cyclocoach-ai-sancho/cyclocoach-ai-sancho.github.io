import test from 'node:test';import assert from 'node:assert/strict';
import {prepareRouteContext,makeReservation,verifyReservation,verifyBoundJournal} from './context.mjs';
import {compareBoundActivity} from './comparison.mjs';
import {makePackage} from '../../coach-route-forecast/session/package-r29-multi-v1.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
import {point,plan,makeTiff,makeManifest} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {prepareGeoTiffTerrain} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {beginJournal,appendJournal,normalizeSample} from '../r32r/journal.mjs';
import {START,ID,OTHER} from '../r32w/fixtures.mjs';
const item={type:'trace',segments:[Array.from({length:13},(_,i)=>point(700000+i*100))]};
const workout={...plan(),criteria:[{metric:'distanceM',min:1190,max:1210},{metric:'estimatedMinutes',min:3.5,max:3.7},{metric:'ascentM',min:17,max:19},{metric:'bandFraction',bands:[2],min:.8,max:1}]};
const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
async function terrain(fn){const b=makeTiff({width:301,...(fn?{fn}:{})}),m=await makeManifest(new Map([['a.tif',b]]));return prepareGeoTiffTerrain(m.manifest,()=>b,{explicit:true,expectedManifestSha:m.sha})}
const ground=await terrain(),packageRecord=await makePackage({item,source:'generated',cacheRevision:'cyclocoach-session-r29-v4-'+'a'.repeat(16),mapDigest:KNOWN_ARCHIVE});
const input={explicit:true,mode:'TRAINING-GENERATED',candidates:[{source:'generated',id:'route',record:packageRecord}],planBytes:bytes(workout),terrain:ground,explicitTerrain:true,selectedId:'route'};
const token=await prepareRouteContext(input),record=await makeReservation(token,{explicit:true,activityId:ID,startAt:START});
async function journal({id=ID,start=START,stop=true,reverse=false,offset=0,repeat=false,accuracy=1,missingAltitude=false}={}){
 const x=await beginJournal(id,start,{provenance:'FIXTURE'}),rows=[x.row];let header=x.header;
 const events=[],runs=repeat?2:1;
 for(let j=0;j<runs;j++){if(j){events.push({kind:'PAUSE',at:start+41000},{kind:'RESUME',at:start+42000})}
  for(let i=0;i<40;i++){const pos=point(reverse?700234-i*6:700000+i*6,6600000+offset),at=start+(j*43+i+1)*1000;events.push(normalizeSample({at,position:{timestamp:at,coords:{latitude:pos.lat,longitude:pos.lon,accuracy,altitude:missingAltitude?null:100+i*.09,altitudeAccuracy:1,speed:6}},heart:{linked:true,valid:true,timestamp:at,value:130},cadence:{linked:true,valid:true,timestamp:at,value:90}}))}
 }
 if(stop)events.push({kind:'STOP',at:start+(runs*43+1)*1000});for(let i=0;i<events.length;i+=60){const z=await appendJournal(header,events.slice(i,i+60));header=z.header;rows.push(...z.rows)}
 return {verified:true,header,rows}
}
test('exact generated package and plan, terrain reopened separately',async()=>{const v=await verifyReservation(record,{explicit:true,terrain:ground,explicitTerrain:true});assert.equal(v.selectionReplayed,true);assert.equal(v.terrainStatus,'REVERIFIED');assert.equal(v.plannedProfile.source,'LOCAL-GEOTIFF-MNT-CANDIDATE');assert.equal(v.planIssuanceVerified,false);assert.equal(v.selectedGeometry.segments[0][0].ele,null)});
test('MNT unavailable: archived choice retained but no refreshed planned relief',async()=>{const v=await verifyReservation(record,{explicit:true});assert.equal(v.selectionReplayed,false);assert.equal(v.plannedProfile,null);assert.equal(v.originalProfile.ascentM,null);assert.equal(v.terrainStatus,'REFERENCE-NOT-REOPENED')});
test('refuse different terrain, fake token, altered artifacts and changed binding',async()=>{await assert.rejects(verifyReservation(record,{explicit:true,terrain:await terrain(()=>100),explicitTerrain:true}),/MNT-DIFFERENT/);await assert.rejects(makeReservation({...token},{explicit:true,activityId:ID,startAt:START}),/CONSENTEMENT/);const a=structuredClone(record);a.planBytes[0]=0;await assert.rejects(verifyReservation(a,{explicit:true}));const b=structuredClone(record);b.binding.startAt++;await assert.rejects(verifyReservation(b,{explicit:true}),/EMPREINTE/);const c=structuredClone(record);c.artifacts[0].record.trace.segments[0][0].lat+=.0001;await assert.rejects(verifyReservation(c,{explicit:true}),/EMPREINTE/)});
test('no selected tie or missing terrain for generated plan',async()=>{await assert.rejects(prepareRouteContext({...input,selectedId:'other'}),/CHOIX/);await assert.rejects(prepareRouteContext({...input,terrain:null}),/CHOIX/);await assert.rejects(prepareRouteContext({...input,candidates:[...input.candidates,{...input.candidates[0],id:'another'}]}),/DOUBLON/)});
test('exact START identity, STOP required',async()=>{const c=await verifyReservation(record,{explicit:true});await assert.rejects(verifyBoundJournal(c,await journal({id:OTHER})),/START-CONFLICT/);await assert.rejects(verifyBoundJournal(c,await journal({start:START+1})),/START-CONFLICT/);await assert.rejects(compareBoundActivity(record,await journal({stop:false}),{explicit:true}),/NOT-SAVED/)});
test('independent planned and recorded relief, matched geometry and repeated route union',async()=>{const v=await compareBoundActivity(record,await journal({repeat:true}),{explicit:true,terrain:ground,explicitTerrain:true});assert.ok(v.geometry.groups.matched.metres>450);assert.ok(v.geometry.distinctProximityIntervalsM<240);assert.equal(v.geometry.completionRate,null);assert.equal(v.planned.profile.ascentM,18);assert.ok(v.observed.observedCoarseAscentM>0);assert.equal(v.samePortionComparison,false);assert.equal(v.activityCountIncrement,0);assert.equal(v.trainingAssessment,'NOT-EVALUATED')});
test('reverse, outside, inaccurate and unknown relief do not become compliance or flat',async()=>{for(const opts of [{reverse:true},{offset:100},{accuracy:10}]){const v=await compareBoundActivity(record,await journal(opts),{explicit:true});assert.equal(v.geometry.groups.matched.metres,0);assert.equal(v.planned.ascentM,null);assert.equal(v.geometry.routeIdentityProven,false)}const u=await compareBoundActivity(record,await journal({missingAltitude:true}),{explicit:true});assert.equal(u.observed.candidateSlopeDistanceM,0);assert.ok(u.observed.unknownCandidateDistanceM>0);assert.equal(u.observed.groups[1].candidateDistanceM,0)});

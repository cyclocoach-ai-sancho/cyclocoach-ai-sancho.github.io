import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareRoutePreview,previewForPosition,readPreviewGeometry} from './route-grade-preview.mjs';
import {createPreviewPositionReplay,replayBoundRoutePreview} from './bound-route-preview.mjs';
import {prepareRouteContext,makeReservation} from '../../native-activity/r32ab/context.mjs';
import {prepareTerrainOriginal,terrainOriginalRow,makeDeviceReservation} from '../../native-activity/r32ac/device-context.mjs';
import {preparePersonalEdgeStudy} from './personal-edge-grade.mjs';
import {makePackV4} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {makePackage} from '../../coach-route-forecast/session/package-r29-multi-v1.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
import {point,plan,makeTiff,makeManifest} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {prepareGeoTiffTerrain} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {beginJournal,appendJournal,normalizeSample} from '../../native-activity/r32r/journal.mjs';
import {START,ID,OTHER} from '../../native-activity/r32w/fixtures.mjs';
const m0=700000,y=6600000,loc=(m,d=0)=>point(m0+m,y+d);
const item={type:'trace',segments:[Array.from({length:13},(_,i)=>loc(i*100))]};
const workout={...plan(),criteria:[{metric:'distanceM',min:1180,max:1220},{metric:'estimatedMinutes',min:3,max:4},{metric:'ascentM',min:0,max:10}]};
const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
const b=makeTiff({width:301,fn:x=>100+Math.max(0,Math.min(x-700200,40))*.055}),manifest=await makeManifest(new Map([['a.tif',b]]));
const ground=await prepareGeoTiffTerrain(manifest.manifest,()=>b,{explicit:true,expectedManifestSha:manifest.sha});
const packageRecord=await makePackage({item,source:'generated',cacheRevision:'cyclocoach-session-r29-v4-'+'a'.repeat(16),mapDigest:KNOWN_ARCHIVE});
const input={explicit:true,mode:'TRAINING-GENERATED',candidates:[{source:'generated',id:'route',record:packageRecord}],planBytes:bytes(workout),terrain:ground,explicitTerrain:true,selectedId:'route'};
const token=await prepareRouteContext(input),record=await makeReservation(token,{explicit:true,activityId:ID,startAt:START});
const sample=(i,m,{gps=true,dy=0,accuracy=2,fixI=i}={})=>{
 const p=loc(m,dy);return normalizeSample({at:START+i*1000,position:gps?{timestamp:START+fixI*1000,coords:{latitude:p.lat,longitude:p.lon,accuracy,altitude:null,altitudeAccuracy:null,speed:6}}:null})
};
async function journal({id=ID,provenance='FIXTURE',stop=true}={}){
 const x=await beginJournal(id,START,{provenance});let header=x.header;const rows=[x.row],events=Array.from({length:61},(_,i)=>sample(i+1,i*6));if(stop)events.push({kind:'STOP',at:START+62000});
 for(let i=0;i<events.length;i+=60){const z=await appendJournal(header,events.slice(i,i+60));header=z.header;rows.push(...z.rows)}
 return {header,rows}
}
const opts={mode:'TRAINING-GENERATED',routeId:'route',revision:'1',generated:item,terrain:ground,explicit:true,explicitTerrain:true};
const profile=await prepareRoutePreview(opts);

test('profile geometry is privately detached and same-class block boundary not a slope transition',()=>{
 const geometry=readPreviewGeometry(profile,{explicit:true});geometry.segments[0][0].lat=0;
 assert.notEqual(readPreviewGeometry(profile,{explicit:true}).segments[0][0].lat,0);
 const p=(lo,hi)=>({routeId:profile.routeId,revision:profile.revision,identity:profile.identity,lowerM:lo,upperM:hi,onRoute:true,forward:true,fresh:true,unique:true});
 assert.throws(()=>readPreviewGeometry(profile),/GEOMETRY/);
 assert.equal(previewForPosition(profile,p(159,161)).currentBand,1);
 assert.equal(previewForPosition(profile,p(199,201)).currentBand,null);
});
test('exact sealed route and durable STOP journal: short ramp previewed ahead, no target',async(t)=>{
 const j=await journal(),before=structuredClone(j);
 const r=await replayBoundRoutePreview({reservation:record,journal:j,terrain:ground,explicit:true,lookaheadM:40});
 assert.equal(r.status,'BOUND-REPLAY-DESCRIPTIVE');assert.equal(r.sampleCount,61);
 assert.equal(r.selectionReplayed,true);assert.ok(r.currentDescriptiveSamples>45);
 const u=r.leadCandidates.find(x=>Math.abs(x.transitionM-200)<.01);assert.ok(u,JSON.stringify(r));assert.equal(u.fromBand,1);assert.equal(u.toBand,4);assert.ok(u.minLeadM>20);assert.ok(u.maxLeadM<=40.01);t.diagnostic('Synthetic ramp conservative lead range m: '+u.minLeadM.toFixed(2)+'–'+u.maxLeadM.toFixed(2));
 assert.equal(r.cadenceTarget,null);assert.equal(r.navigationAuthorized,false);assert.equal(r.gradeQualified,false);assert.deepEqual(j,before);
});
test('original terrain required and journal tampering, mismatch or non-STOP refused; no reservation no forecast',async()=>{
 const j=await journal();
 await assert.rejects(replayBoundRoutePreview({reservation:record,journal:j,explicit:true}),/CONFLICT/);
 await assert.rejects(replayBoundRoutePreview({reservation:record,journal:await journal({id:OTHER}),terrain:ground,explicit:true}),/CONFLICT/);
 await assert.rejects(replayBoundRoutePreview({reservation:record,journal:await journal({stop:false}),terrain:ground,explicit:true}),/STOP/);
 const bad=structuredClone(j);bad.rows[1].event.gps.lat+=.01;await assert.rejects(replayBoundRoutePreview({reservation:record,journal:bad,terrain:ground,explicit:true}),/DIGEST/);
 const no=await replayBoundRoutePreview({journal:j,explicit:true});assert.equal(no.status,'NO-BOUND-ROUTE');assert.equal(no.cadenceTarget,null);assert.equal(no.mode,null);
});
test('device-shaped reservation, exact archived terrain and real journal shape replay separately',async()=>{
 const terrainToken=await prepareTerrainOriginal({explicit:true,manifestBytes:new TextEncoder().encode(manifest.manifest),expectedManifestSha:manifest.sha,tiles:[{name:'a.tif',bytes:b}]});
 const r=await makeDeviceReservation(token,{explicit:true,activityId:ID,startAt:START,terrainToken});
 const j=await journal({provenance:'DEVICE'});const x=await replayBoundRoutePreview({reservation:r,journal:j,terrainRow:terrainOriginalRow(terrainToken),explicit:true});
 assert.equal(x.provenance,'DEVICE');assert.equal(x.selectionReplayed,true);assert.ok(x.previewedDistinctTransitions>=1);assert.equal(x.physicalPositionValidated,false);
 await assert.rejects(replayBoundRoutePreview({reservation:r,journal:await journal(),terrain:ground,explicit:true}),/FIXTURE/);
 const row=terrainOriginalRow(terrainToken);row.tiles[0].bytes[100]^=1;await assert.rejects(replayBoundRoutePreview({reservation:r,journal:j,terrainRow:row,explicit:true}));
});
test('GPS missing/stale, reversal and pause reset; no position inferred from cached Dura or GPS',()=>{
 const o=createPreviewPositionReplay(profile,{explicit:true});let x;
 for(let i=1;i<=29;i++)x=o.accept(sample(i,(i-1)*6));
 assert.equal(x.status,'UPCOMING-DESCRIPTIVE');assert.equal(x.upcomingBand,4);
 x=o.accept(sample(30,162));assert.equal(x.status,'DIRECTION-NOT-FORWARD');assert.equal(x.currentBand,null);
 x=o.accept(sample(31,174,{gps:false}));assert.equal(x.status,'GPS-UNAVAILABLE');
 x=o.accept(sample(32,180,{fixI:27}));assert.equal(x.status,'GPS-UNAVAILABLE');
 x=o.accept({kind:'PAUSE',at:START+33000});assert.equal(x.currentBand,null);
 x=o.accept(sample(34,180));assert.equal(x.currentBand,null);
});
test('parallel trace branches remain ambiguous, regardless of earlier route progress',async()=>{
 const parallel={type:'trace',segments:[[
  ...Array.from({length:7},(_,i)=>loc(i*100)),loc(600,6),
  ...Array.from({length:6},(_,i)=>loc(500-i*100,6))
 ]]};
 const p=await prepareRoutePreview({...opts,generated:parallel,terrain:null,explicitTerrain:false});
 const o=createPreviewPositionReplay(p,{explicit:true});
 assert.equal(o.accept(sample(1,0,{dy:3})).status,'AMBIGUOUS-TRACE');
 assert.equal(o.accept(sample(2,6,{dy:3})).currentBand,null);
});

test('bound replay refuses an upcoming transition when exact personal FIT-versus-MNT disagrees',async()=>{
 const box=[46.48,2.98,46.52,3.03],nodes=item.segments[0].map((p,i)=>({type:'node',id:i+1,lat:p.lat,lon:p.lon,tags:{}}));
 const pack=await makePackV4({dataset:'osm-'+'a'.repeat(64),snapshot:'2026-01-01T00:00:00Z',boxes:[box],nodes,ways:[{type:'way',id:10,nodes:nodes.map(n=>n.id),tags:{highway:'tertiary',surface:'asphalt'}}],relations:[]},box,{id:'fixture',source:'synthetic'});
 const study=await preparePersonalEdgeStudy([pack]);
 for(let i=1;i<=3;i++){
  const seg=Array.from({length:13},(_,j)=>{const m=204+j*92/12;return {...loc(m),alt:200+i*3+m*.055,time:j+100}});
  assert.equal(study.addRide({id:'ride'+i,day:'2026-01-0'+i,activityKind:'road',altitudeSource:'FIT-BAROMETRIC-DECLARED',segments:[seg]}).passes,1)
 }
 const evaluation=study.evaluate({terrain:ground,explicitTerrain:true});assert.equal(evaluation.rows[0].fitMntStatus,'FIT-MNT-DISAGREEMENT');
 const j=await journal(),r=await replayBoundRoutePreview({reservation:record,journal:j,terrain:ground,explicit:true,personalEvidence:{study,evaluation,explicit:true}});
 assert.equal(r.personalEvidenceApplied,true);assert.ok(r.personalEvidenceMetres['SOURCES-DISAGREE']>0);
 assert.ok(r.statusCounts['PERSONAL-UPCOMING-CONFLICT']>0);assert.ok(r.statusCounts['PERSONAL-CURRENT-CONFLICT']>0);
 assert.equal(r.leadCandidates.some(x=>Math.abs(x.transitionM-200)<.01),false);assert.equal(r.cadenceTarget,null);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {preparePersonalEdgeStudy} from './personal-edge-grade.mjs';
import {makePackV4} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {makeManifest,makeTiff,point} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {prepareGeoTiffTerrain} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-01-01T00:00:00Z',box=[46.49,2.99,46.51,3.01];
const node=(id,x,y=6600000)=>{const {lat,lon}=point(x,y);return {type:'node',id,lat,lon,tags:{}}};
const way=(id,nodes,tags={})=>({type:'way',id,nodes,tags:{highway:'tertiary',surface:'asphalt',...tags}});
async function setup({parallel=false,oneway=false,short=false}={}){
 const end=short?700025:700200, nodes=[node(1,700000),node(2,end)],ways=[way(10,[1,2],oneway?{oneway:'yes'}:{})];
 if(parallel){nodes.push(node(3,700000,6600003),node(4,end,6600003));ways.push(way(20,[3,4],{surface:'gravel'}))}
 return preparePersonalEdgeStudy([await makePackV4({dataset,snapshot,boxes:[box],nodes,ways,relations:[]},box,{id:'fixture',source:'synthetic'})]);
}
async function terrain(grade=5.5,missing=false){
 const rs=new Map([['a.tif',makeTiff({fn:x=>missing&&Math.abs(x-700100)<=5?-9999:100+(x-700000)*grade/100})]]),{manifest,sha}=await makeManifest(rs);
 return prepareGeoTiffTerrain(manifest,id=>rs.get(id),{explicit:true,expectedManifestSha:sha});
}
function ride(i,{reverse=false,grade=5.5,source='FIT-BAROMETRIC-DECLARED',start=700005,end=700195,day='2026-01-0'+i}={}){
 const n=Math.ceil((end-start)/8),seg=Array.from({length:n+1},(_,j)=>{const x=start+(end-start)*(reverse?1-j/n:j/n);return {...point(x),alt:200+i*3+(x-700000)*grade/100,time:j+100}});
 return {id:'ride'+i,day,activityKind:'road',altitudeSource:source,segments:[seg]};
}
const checkNoActivation=x=>{assert.equal(x.gradeQualified,false);assert.equal(x.cadenceTarget,null);assert.equal(x.activationAuthorized,false);assert.equal(x.referenceIndependentProven,false)};
test('three distinct days, mixed travel direction normalized, same edge and exact MNT interval; agreement remains descriptive',async()=>{
 const s=await setup();for(let i=1;i<=3;i++)assert.equal(s.addRide(ride(i,{reverse:i===2})).passes,1);
 const r=s.evaluate({terrain:await terrain(),explicitTerrain:true});assert.equal(r.observedEdges,1);const e=r.rows[0];assert.equal(e.days,3);assert.equal(e.reversePasses,1);assert.equal(e.status,'DESCRIPTIVE-AGREEMENT');assert.ok(Math.abs(e.grade-5.5)<.001);checkNoActivation(e);checkNoActivation(r)
});
test('same-day duplicate forms only one independent day, exact duplicate rejected',async()=>{
 const s=await setup();for(let i=1;i<=3;i++)assert.equal(s.addRide(ride(i,{day:'2026-01-01'})).passes,1);
 assert.equal(s.addRide(ride(1)).status,'DUPLICATE');assert.equal(s.evaluate().rows[0].status,'INSUFFICIENT-DAYS')
});
test('unknown source cannot be promoted by agreement; a terrain-corrected FIT is rejected',async()=>{
 const s=await setup();for(let i=1;i<=3;i++)s.addRide(ride(i,{source:'FIT-ALTITUDE-UNKNOWN'}));assert.equal(s.addRide(ride(4,{source:'FIT-MNT-CORRECTED'})).status,'NON-INDEPENDENT-SOURCE');const r=s.evaluate({terrain:await terrain(),explicitTerrain:true});assert.equal(r.rows[0].status,'FIT-PROVENANCE-UNKNOWN');assert.equal(r.rows[0].fitMntStatus,'DESCRIPTIVE-AGREEMENT');assert.equal(r.rows[0].grade,null)
});
test('MNT disagreement, hole or no terrain never gives grade; within-day/pass disagreement not averaged away',async()=>{
 const s=await setup();for(let i=1;i<=3;i++)s.addRide(ride(i));
 assert.equal(s.evaluate().rows[0].status,'MNT-UNAVAILABLE');
 assert.equal(s.evaluate({terrain:await terrain(2),explicitTerrain:true}).rows[0].status,'FIT-MNT-DISAGREEMENT');
 assert.equal(s.evaluate({terrain:await terrain(5.5,true),explicitTerrain:true}).rows[0].status,'MNT-UNAVAILABLE');
 s.addRide(ride(4,{grade:9,day:'2026-01-01'}));assert.equal(s.evaluate({terrain:await terrain(),explicitTerrain:true}).rows[0].status,'INCONSISTENT-FIT')
});
test('missing samples, repeated timestamps, disjoint partial passages, short road, wrong-way and excluded parallel road cannot create full-edge sample',async()=>{
 const s=await setup(),r=ride(1);r.segments[0][12].alt=null;assert.equal(s.addRide(r).passes,0);
 const d=ride(2);d.segments[0][12].time=d.segments[0][11].time;assert.equal(s.addRide(d).passes,0);
 const p=ride(3,{start:700005,end:700095}),q=ride(4,{start:700105,end:700195});assert.equal(s.addRide({...p,segments:[...p.segments,...q.segments.map(seg=>seg.map(x=>({...x,time:x.time+200})))]}).passes,0);
 assert.equal((await setup({short:true})).addRide(ride(1,{end:700020})).passes,0);
 assert.equal((await setup({oneway:true})).addRide(ride(1,{reverse:true})).passes,0);
 assert.equal((await setup({parallel:true})).addRide(ride(1)).passes,0);
});
test('read and write budgets fail closed, interrupted ride not partially registered',async()=>{
 const s=await setup();assert.equal(s.addRide(ride(1),{maxSamples:2}).status,'SAMPLE-BUDGET');assert.equal(s.addRide(ride(2),{signal:{aborted:true}}).status,'INTERRUPTED');
 assert.equal(s.evaluate().eligibleRideCount,0);for(let i=1;i<=3;i++)s.addRide(ride(i));
 assert.equal(s.evaluate({terrain:await terrain(),explicitTerrain:true,maxCoverageChecks:0}).rows[0].status,'MNT-UNAVAILABLE');
 await assert.rejects(async()=>s.evaluate({terrain:await terrain()}),/TERRAIN/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {partition} from './stages-v1.mjs';
import {planWindows} from './zone-windows-v1.mjs';
import {preparePair} from './zone-rejoin-v1.mjs';
import {createPairObserver,createSingleWindowObserver} from './zone-observation-v1.mjs';
import {prepareSingleWindow,rejoinSingle} from './zone-single-v1.mjs';
import {sealPack} from '../../coach-route-choice/legacy/package.mjs';
import {PROFILE} from '../../coach-route-choice/legacy/policy.mjs';
import {revisionKey} from './map-catalog-v1.mjs';
const centre=forward(49,0.2),loc=(x,y)=>({...inverse(centre[0]+x,centre[1]+y),ele:null}),digest='a'.repeat(64),array=async stream=>{const out=[];for await(const x of stream)out.push(x);return out};
async function fixture({parallel=false,single=false}={}){
 const pts=Array.from({length:9},(_,i)=>({...loc(i*100,0),segmentStart:i===0})),stages=await array(partition(pts,{originalDigest:digest})),windows=await array(planWindows(stages,{targetM:420,marginM:250}));
 const coords=pts.map((p,i)=>[i+1,p]).concat([[10,loc(200,100)],[11,loc(350,100)],[12,loc(450,100)],[13,loc(500,100)]]);
 if(parallel)coords.push([14,loc(200,104)],[15,loc(350,104)]);
 const node=([id,p])=>({type:'node',id,lat:p.lat,lon:p.lon,tags:{}}),way=(id,nodes)=>({type:'way',id,nodes,tags:{highway:'residential',surface:'asphalt',oneway:'yes'}});
 const elements=[...coords.map(node),way(100,[1,2,3,4,5,6,7,8,9]),way(101,[3,10,11,12,13,7])];if(parallel)elements.push(way(102,[14,15]));
 const body={schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'fixture',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:[48.9,0.1,49.1,0.3],elements,elevations:[]},raw=await sealPack(body);
 const pinned={state:{key:await revisionKey(body),generation:1},forWindow:async function*(){yield raw}};const full=single?(await array(planWindows(stages,{targetM:12000,marginM:250})))[0]:null;
 const cap=single?await prepareSingleWindow(full,pinned):await preparePair(windows[0],windows[1],pinned);
 const store={meta:async()=>({status:'stored',originalDigest:digest}),readStage:async(_id,i)=>stages[i]};
 const observer=single?await createSingleWindowObserver(full,store,'fixture',{anchorOrdinal:0,cap}):await createPairObserver(cap,store,'fixture',{anchorOrdinal:0});let t=1000;
 const feed=(x,y,accuracy=3,age=0)=>{const r=observer.observe({...loc(x,y),accuracy,timestamp:t},t+age);t+=2000;return r};
 const anchor=()=>{let r;for(let x=0;x<=200;x+=20)r=feed(x,0);return r};
 const detour=()=>{for(let y=20;y<=100;y+=20)feed(200,y);feed(220,100);return feed(240,100)};
 return {observer,feed,anchor,detour,cap,store};
}
test('three corroborated on-trace fixes then off-trace directed association and downstream candidate',async()=>{
 const {anchor,detour,feed}=await fixture();assert.equal(anchor().mode,'SUR-TRACE');const r=detour();assert.equal(r.mode,'RACCORDEMENT-CANDIDAT');assert.equal(r.candidate.entryEdge.wayId,101);assert.equal(r.candidate.rejoinOrdinal,6);assert.ok(r.candidate.totalM>100);assert.equal(r.navigationAuthorized,false);assert.equal(r.gpsAssociationProven,false);
 const loss=feed(260,100,50);assert.equal(loss.mode,'GPS-INDISPONIBLE');assert.equal(loss.candidate,undefined);assert.equal(feed(280,100).candidate,undefined);assert.equal(feed(300,100).mode,'ANCRE-A-RECONFIRMER');
});
test('parallel directed road ambiguity refuses candidate',async()=>{
 const {anchor,detour}=await fixture({parallel:true});anchor();const r=detour();assert.equal(r.mode,'HORS-TRACE-SANS-ASSOCIATION');assert.equal(r.candidate,undefined);
});
test('no departure anchor, stationary, stale, teleport and wrong trace revision refused',async()=>{
 const {feed,cap,store}=await fixture();for(let x=220;x<=280;x+=20)assert.equal(feed(x,100).candidate,undefined);
 assert.equal(feed(280,100).candidate,undefined);assert.equal(feed(300,100,3,11000).mode,'GPS-INDISPONIBLE');feed(0,0);assert.equal(feed(800,0).mode,'GPS-DISCONTINU');
 await assert.rejects(createPairObserver(cap,{...store,meta:async()=>({status:'stored',originalDigest:'b'.repeat(64)})},'fixture',{anchorOrdinal:0}),/ANCRE/);
});

test('single verified window returns downstream local detour, never crosses a zone',async()=>{
 const {anchor,detour,feed,cap}=await fixture({single:true});assert.equal(anchor().mode,'SUR-TRACE');const r=detour();assert.equal(r.mode,'RACCORDEMENT-CANDIDAT');assert.equal(r.candidate.rejoinOrdinal,6);assert.ok(r.candidate.edges.every(e=>!e.transition&&e.window===0));assert.equal(r.navigationAuthorized,false);assert.equal(feed(260,100,50).candidate,undefined);
 assert.throws(()=>rejoinSingle({...cap},{currentOrdinal:2,targets:[]}),/GRAPHE/);
});
test('single verified window with ambiguous parallel road still refuses recalculation',async()=>{
 const {anchor,detour}=await fixture({single:true,parallel:true});anchor();assert.equal(detour().mode,'HORS-TRACE-SANS-ASSOCIATION');
});

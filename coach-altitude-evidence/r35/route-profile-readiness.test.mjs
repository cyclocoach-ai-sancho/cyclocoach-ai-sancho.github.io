import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPreparedProfileCoverage as review,reviewRouteProfileAlternatives as alternatives} from './route-profile-readiness.mjs';
import {prepareRoutePreview} from '../r34/route-grade-preview.mjs';
import {preparePersonalEdgeStudy} from '../r34/personal-edge-grade.mjs';
import {makePackV4} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {point,gpx,makeTiff,makeManifest} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {prepareGeoTiffTerrain} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
// Node has no DOMParser. Test-only adapter for the exact XML emitted by the
// existing gpx() fixture; never shipped to Chrome, never accepts arbitrary XML.
// The real legacy parseGPX still performs its byte/count/coordinate checks.
// These tests cover the profile consumer, not browser XML parser conformance.
const ns='http://www.topografix.com/GPX/1/1';
function fixtureNode(localName,children=[],attrs={},textContent=''){
 return {localName,namespaceURI:ns,children,textContent,getAttribute:k=>attrs[k]??null};
}
class FixtureDOMParser {
 parseFromString(xml,format){
  assert.equal(format,'application/xml');
  const root=xml.match(/^<gpx version="1\.1" xmlns="http:\/\/www\.topografix\.com\/GPX\/1\/1">([\s\S]*)<\/gpx>$/);
  assert.ok(root,'expected only the GPX fixture grammar');
  function parseChildren(body,re,convert){
   const nodes=[];let end=0;
   for(const m of body.matchAll(re)){assert.equal(m.index,end);nodes.push(convert(m));end=m.index+m[0].length}
   assert.equal(end,body.length,'unconsumed fixture XML');return nodes;
  }
  const tracks=parseChildren(root[1],/<trk>([\s\S]*?)<\/trk>/g,t=>fixtureNode('trk',
   parseChildren(t[1],/<trkseg>([\s\S]*?)<\/trkseg>/g,s=>fixtureNode('trkseg',
    parseChildren(s[1],/<trkpt lat="([^"]+)" lon="([^"]+)">(?:<ele>([^<]+)<\/ele>)?<\/trkpt>/g,p=>fixtureNode('trkpt',
     p[3]===undefined?[]:[fixtureNode('ele',[],{},p[3])],{lat:p[1],lon:p[2]}))))));
  return {documentElement:fixtureNode('gpx',tracks,{version:'1.1'}),getElementsByTagNameNS:()=>[]};
 }
}
const actualDOMParser=globalThis.DOMParser;
if(!actualDOMParser){globalThis.DOMParser=FixtureDOMParser;test.after(()=>{delete globalThis.DOMParser})}
const opt={mode:'TRAINING-GENERATED',explicit:true,routeId:'fixture',revision:'1'};
const route=(slope=0)=>({type:'trace',segments:[[point(700000,6600000,100),point(700200,6600000,100+2*slope)]]});
const ramp=()=>({type:'trace',segments:[[point(700000,6600000,100),point(700060,6600000,100),point(700100,6600000,102.2),point(700200,6600000,102.2)]]});
async function terrain(fn){const raws=new Map([['a.tif',makeTiff({fn})]]),{manifest,sha}=await makeManifest(raws);return prepareGeoTiffTerrain(manifest,id=>raws.get(id),{explicit:true,expectedManifestSha:sha})}
const rampFn=x=>100+Math.max(0,Math.min(x-700060,40))*.055;
const prepared=(generated=route(),t=null)=>prepareRoutePreview({...opt,generated,terrain:t,explicitTerrain:!!t});
const eq=(a,b,tol=.01)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
test('R35K generated route without altitude: all metres unknown, not flat',async()=>{
 const p=await prepared(),r=review(p,{explicit:true});eq(r.knownM,0);eq(r.unknownM,p.distanceM);eq(r.longestUnknownM,p.distanceM);assert.equal(r.status,'NO-DESCRIPTIVE-BAND');assert.equal(r.transitionCount,0);assert.equal(r.unknownRanges[0].reasons[0],'MISSING-OR-REJECTED-ALTITUDE');
});
test('R35K short ramp on exact existing terrain and geometry: opportunity before transition, no physical proof',async()=>{
 const p=await prepared(ramp(),await terrain(rampFn)),r=review(p,{explicit:true});
 assert.ok(r.transitionCount>=2);assert.ok(r.shortClassRunCount>=1);
 const first=r.transitions.find(x=>x.toBand===4);assert.ok(first);eq(first.transitionM,60);eq(first.maxGeometricLeadM,40);eq(first.geometricRoomM,12);
 assert.equal(first.hasConservativeRoom,true);assert.equal(r.physicalCoverageProven,false);assert.equal(r.cadenceTarget,null);assert.equal(r.previewQualified,false);
});
test('R35K unknown intervals stop transitions, denominator includes all route metres',async()=>{
 const p=await prepared(ramp(),await terrain(x=>x>=700060&&x<=700105?-9999:rampFn(x))),r=review(p,{explicit:true});
 assert.ok(r.unknownM>0);eq(r.knownM+r.unknownM,r.routeDistanceM);assert.ok(r.knownFraction<1);assert.ok(r.unknownRanges.length);
 for(const t of r.transitions)assert.ok(r.unknownRanges.every(g=>!(g.startM<t.transitionM&&g.endM>=t.transitionM)));
});
test('R35K GPX and incomplete MNT compared separately, no automatic replacement or splice',async()=>{
 // Subdivide the trace so the conservative overlay can reject the
 // complete edges crossing NoData without rejecting the entire trace.
 const item={type:'trace',segments:[[0,20,40,60,90,110,140,170,200].map(x=>point(700000+x,6600000,100+x*.055))]};
 const raw=gpx([item]),before=raw.slice(),t=await terrain(x=>x>=700060&&x<=700105?-9999:100+(x-700000)*.055);
 const r=await alternatives({...opt,mode:'TRAINING-IMPORTED',gpxBytes:raw,terrain:t,explicitTerrain:true});
 assert.equal(r.candidates.length,2);assert.equal(r.candidates[0].source,'GPX-DECLARED');assert.equal(r.candidates[1].source,'MNT-CANDIDATE');
 assert.ok(r.candidates[0].knownFraction>r.candidates[1].knownFraction);assert.equal(r.selectedSource,null);assert.equal(r.automaticSourceSwitch,false);assert.deepEqual(raw,before);
});
test('R35K single edge crossing NoData: entire candidate rejected, GPX kept separate',async()=>{
 const raw=gpx([route(5.5)]),t=await terrain(x=>x>=700060&&x<=700105?-9999:100+(x-700000)*.055);
 const r=await alternatives({...opt,mode:'TRAINING-IMPORTED',gpxBytes:raw,terrain:t,explicitTerrain:true});
 assert.equal(r.terrainStatus,'NO-MNT-OVERLAY');assert.equal(r.candidates.length,1);assert.equal(r.candidates[0].source,'GPX-DECLARED');assert.equal(r.selectedSource,null);
});
test('R35K generated alternative reports missing original and separate MNT candidate',async()=>{
 const r=await alternatives({...opt,generated:ramp(),terrain:await terrain(rampFn),explicitTerrain:true});
 assert.equal(r.candidates[0].source,'NO-ALTITUDE');assert.equal(r.candidates[0].knownM,0);assert.equal(r.candidates[1].source,'MNT-CANDIDATE');assert.ok(r.candidates[1].knownM>0);assert.equal(r.comparisonScope,'SEPARATE-PROFILE-AXES-NO-SPLICING');
});
test('R35K FREE-GPS has no anticipated route, cannot sneak in source',async()=>{
 const r=await alternatives({mode:'FREE-GPS',explicit:true});assert.equal(r.status,'NO-BOUND-ROUTE');assert.equal(r.candidates.length,0);assert.equal(r.gradeQualified,false);
 await assert.rejects(alternatives({mode:'FREE-GPS',explicit:true,generated:route()}));
});
test('R35K copied/unissued profile, wrong consent and out-of-policy width rejected',async()=>{
 const p=await prepared();
 assert.throws(()=>review(structuredClone(p),{explicit:true}));assert.throws(()=>review(p));assert.throws(()=>review(p,{explicit:true,positionWidthM:29}));
});
test('R35K explicit lookahead and proxy width expose room not promised physical lead',async()=>{
 const p=await prepared(ramp(),await terrain(rampFn));const r=review(p,{explicit:true,lookaheadM:20,positionWidthM:28}),q=review(p,{explicit:true,lookaheadM:20,positionWidthM:4});
 assert.equal(r.transitionsWithConservativeRoom,0);assert.ok(q.transitionsWithConservativeRoom>0);eq(r.knownM,q.knownM);assert.equal(q.physicalCoverageProven,false);
});
test('R35K signed neutral types preserved separately from 8-band transition totals',async()=>{
 const raw=gpx([{type:'trace',segments:[[point(700000,6600000,100),point(700200,6600000,101)]]}]);
 const r=await alternatives({...opt,mode:'FREE-GPX',gpxBytes:raw});const p=r.candidates[0];
 assert.ok(p.metresByKind['QUASI-PLAT-POSITIF']>190);assert.equal(p.metresByKind['PLAT-0'],undefined);assert.equal(p.metresByBand.length,8);
});
test('R35K 150 km prepared GPX coverage has no additional kilometre cap',async()=>{
 const points=Array.from({length:751},(_,i)=>point(700000+i*200,6600000,100+i));
 const r=await alternatives({...opt,mode:'TRAINING-IMPORTED',gpxBytes:gpx([{type:'trace',segments:[points]}])});
 assert.ok(r.candidates[0].routeDistanceM>149999);assert.ok(r.candidates[0].knownFraction>.99);assert.equal(r.candidates[0].transitionCount,0);
});
test('R35K verified personal conflict reduces candidate coverage and stale mask cannot reopen it',async()=>{
 const dataset='osm-'+'a'.repeat(64),snapshot='2026-01-01T00:00:00Z',box=[46.49,2.99,46.51,3.01];
 const nodes=[700000,700200].map((x,i)=>{const {lat,lon}=point(x);return {type:'node',id:i+1,lat,lon,tags:{}}});
 const s=await preparePersonalEdgeStudy([await makePackV4({dataset,snapshot,boxes:[box],nodes,ways:[{type:'way',id:10,nodes:[1,2],tags:{highway:'tertiary',surface:'asphalt'}}],relations:[]},box,{id:'fixture',source:'synthetic'})]);
 const ride=i=>({id:'ride'+i,day:'2026-01-0'+i,activityKind:'road',altitudeSource:'FIT-BAROMETRIC-DECLARED',segments:[Array.from({length:25},(_,j)=>{const x=700005+j*190/24;return {...point(x),alt:200+i*3+(x-700000)*.055,time:j+100}})]});
 for(let i=1;i<=3;i++)s.addRide(ride(i));
 const t=await terrain(x=>100+(x-700000)*.02),p=await prepared(route(),t),e=s.evaluate({terrain:t,explicitTerrain:true}),mask=s.corroborateProfile(p,{evaluation:e,explicit:true});
 const r=review(p,{explicit:true,personalMask:mask});assert.ok(r.conflictM>0);assert.ok(r.unmaskedKnownM>r.knownM);assert.equal(r.gradeQualified,false);assert.ok(r.unknownRanges.some(x=>x.reasons.includes('PERSONAL-CONFLICT')));
 assert.throws(()=>review(p,{explicit:true,personalMask:structuredClone(mask)}));s.addRide(ride(4));assert.throws(()=>review(p,{explicit:true,personalMask:mask}));
});
test('R35K explicit terrain consent and aborted review stop without choice',async()=>{
 const t=await terrain(rampFn);await assert.rejects(alternatives({...opt,generated:ramp(),terrain:t}),/MNT-CONSENTEMENT/);
 const c=new AbortController();c.abort();await assert.rejects(alternatives({...opt,generated:ramp(),signal:c.signal}),/INTERRUPTED/);
});

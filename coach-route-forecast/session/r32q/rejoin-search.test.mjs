import test from 'node:test';import assert from 'node:assert/strict';
import {makePackV4,digestText,verifyPackV4} from '../../../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4,installMapSetV4,rebuildInstalledSetV4} from '../../../coach-route-choice/policy-v4/map-set-v4.mjs';
import {revisionKeyV4} from '../../../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {splitSelectedAxisV4} from '../../../coach-route-choice/policy-v4/projected-departure-v4.mjs';
import {bindSelectedRouteWithSearchV4,selectedTraceDigestV4} from './source-binding.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z';
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),nodes=[node(1,49.001,.001),node(2,49.001,.003),node(3,49.001,.005),node(4,49.003,.003),node(5,49.003,.005),node(6,49.001,.007),node(7,49.001,.009)];
const way=(id,n,tags={})=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...tags}});
const ways=[way(10,[1,2],{oneway:'yes'}),way(20,[2,3]),way(40,[2,4]),way(50,[4,5]),way(60,[5,3]),way(70,[3,6]),way(80,[6,7],{surface:'gravel'})];
const rel=(k='no_right_turn')=>({type:'relation',id:101,tags:{type:'restriction',restriction:k},members:[{type:'way',ref:10,role:'from'},{type:'node',ref:2,role:'via'},{type:'way',ref:20,role:'to'}]});
const e=(from,to,wayId)=>({from,to,wayId}),track=(ids,ns=nodes)=>({type:'trace',segments:[ids.map(id=>{const n=ns.find(n=>n.id===id);return {lat:n.lat,lon:n.lon,ele:null}})]});
function catalogFixture(){const rows=new Map();return {rows,async install(raw){const {meta}=await verifyPackV4(raw),revision=await revisionKeyV4(meta),k=revision+':'+meta.id,alreadyPresent=rows.has(k);rows.set(k,{raw});return {revision,id:meta.id,alreadyPresent}},async readPack(rev,id){return rows.get(rev+':'+id)??null}}}
async function fixture({rs=[rel()],ws=ways,ns=nodes}={}){
 const raw={dataset,snapshot,nodes:ns,ways:ws,relations:rs},packs=await Promise.all([[49,0,49.01,.0045],[49,.004,49.01,.01]].map((b,i)=>makePackV4(raw,b,{id:'zone-'+i,source:'synthetic'}))),manifest=await sealMapSetV4(packs),expectedManifestSha=await digestText(manifest),catalog=catalogFixture();
 const installed=await installMapSetV4(catalog,manifest,async id=>packs[Number(id.at(-1))],{expectedManifestSha,explicit:true});
 return {catalog,manifest,expectedManifestSha,expectedRevision:installed.revision,packs,explicit:true}
}
async function bind(f,item,more={}){return bindSelectedRouteWithSearchV4({...f,item,source:'imported',expectedTraceSha:await selectedTraceDigestV4(item),...more})}
const guard=r=>{for(const k of ['navigationAuthorized','routingAuthorized','activationAuthorized','routeGuidanceActive','roadIdentityProven','gpsAssociationProven','sourceAuthenticityProven','sourceClosureProven','voiceAllowed'])assert.equal(r[k],false);assert.equal(r.cadenceTarget,null)};
import {createBoundRejoinSearchV4} from './rejoin-search.mjs';
import {metres} from '../../../coach-route-weather/legacy/gpx.mjs';
const search=(r,options)=>r.searchRejoin({selectedBindingId:r.bindingId,incomingEdge:e(1,2,10),currentOrdinal:0,...options});
const km=(chain,ns=nodes)=>chain.reduce((s,x)=>s+metres(ns.find(n=>n.id===x.from),ns.find(n=>n.id===x.to)),0);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} vs ${y}`);
test('actual V4 no-turn forces an alternative chain through both verified packs; private postcheck, scalar result only',async()=>{
 const f=await fixture(),t=track([2,3,6]),copy=structuredClone(t),r=await bind(f,t),x=search(r);
 assert.equal(x.status,'V4-REJOIN-CALCULATION-CANDIDATE');assert.equal(x.candidateAccepted,true);assert.equal(x.postcheckPassed,true);assert.equal(x.transitionCount,4);assert.equal(x.targetAdvanceEdges,1);near(x.candidateDistanceM,km([e(2,4,40),e(4,5,50),e(5,3,60)]));assert.equal(x.zeroDetour,false);assert.equal(x.originalReplaced,false);assert.deepEqual(t,copy);for(const k of ['route','edges','path','destination','outgoingEdge','incomingEdge','rejoinOrdinal'])assert.equal(Object.hasOwn(x,k),false);guard(x)
});
test('only-turn with legal zero-detour is distinct from a positive detour; target cannot be prior to current ordinal',async()=>{
 const f=await fixture({rs:[rel('only_straight_on')]}),r=await bind(f,track([2,3,6]));const now=search(r),later=search(r,{currentOrdinal:1});
 assert.equal(now.zeroDetour,true);near(now.candidateDistanceM,0);assert.equal(now.transitionCount,1);assert.equal(later.zeroDetour,false);near(later.candidateDistanceM,km([e(2,3,20)]));assert.equal(later.targetAdvanceEdges,0);guard(later)
});
test('earlier legal target excluded when progress ordinal advances; shortest later target is searched',async()=>{
 const f=await fixture(),r=await bind(f,track([2,4,5,3,6])),a=search(r),b=search(r,{currentOrdinal:1});
 assert.equal(a.zeroDetour,true);assert.equal(b.zeroDetour,false);near(b.candidateDistanceM,km([e(2,4,40)]));assert.equal(b.targetAdvanceEdges,0)
});
test('no candidate in disconnected verified set does not mean no road exists; distance limit distinct',async()=>{
 const ns=[...nodes,node(8,49.007,.006),node(9,49.007,.008)],f=await fixture({ns,ws:[...ways,way(90,[8,9])]});
 const r=await bind(f,track([8,9],ns)),x=search(r);assert.equal(x.status,'NO-CANDIDATE-IN-VERIFIED-SET');assert.equal(x.candidateDistanceM,null);guard(x);
 const a=await bind(f,track([2,3,6]));const lim=search(a,{maxDistanceM:1});assert.equal(lim.status,'DISTANCE-LIMIT');assert.equal(lim.candidateAccepted,false)
});
test('old binding, missing/malformed incoming, invalid ordinal, work limit, cancellation fail closed',async()=>{
 const f=await fixture(),r=await bind(f,track([2,3,6]));
 assert.equal(search(r,{selectedBindingId:'0'.repeat(64)}).status,'BINDING-PIN-MISMATCH');
 for(const incomingEdge of [null,e(8,9,90),{from:'1',to:'2',wayId:'10'}])assert.equal(search(r,{incomingEdge}).status,'INCOMING-EDGE-UNKNOWN');
 assert.equal(search(r,{currentOrdinal:-1}).status,'ORDINAL-REVIEW');
 for(const budget of [{maxWork:1},{maxExpanded:1}]){const x=search(r,budget);assert.equal(x.status,'WORK-LIMIT');assert.equal(x.candidateAccepted,false);assert.equal(x.candidateDistanceM,null)}
 assert.equal(search(r,{signal:{aborted:true}}).status,'INTERRUPTED');
 let n=0;const interrupted=search(r,{signal:{get aborted(){return ++n>6}}});assert.equal(interrupted.status,'INTERRUPTED');assert.equal(interrupted.candidateAccepted,false)
});
test('compare every incoming state and admissible resume ordinal with independent exhaustive edge-state relaxation',async()=>{
 const f=await fixture(),m=await rebuildInstalledSetV4(f.catalog,f.manifest,{expectedManifestSha:f.expectedManifestSha}),g=m.graph,t=track([2,4,5,3,6]),r=await bind(f,t);
 const id=x=>[x.from,x.to,x.wayId].join(':'),original=[e(2,4,40),e(4,5,50),e(5,3,60),e(3,6,70)],legal=(a,b)=>a.to===b.from&&b.to!==a.from&&g.transition(a,b);
 for(const a of g.edges){
  const distances=new Map(g.edges.map(x=>[id(x),id(x)===id(a)?0:Infinity]));
  for(let k=0;k<g.edges.length;k++)for(const p of g.edges)for(const q of g.edges)if(legal(p,q))distances.set(id(q),Math.min(distances.get(id(q)),distances.get(id(p))+metres(g.nodes.get(q.from),g.nodes.get(q.to))));
  for(let i=0;i<original.length;i++){
   const ref=Math.min(...g.edges.filter(x=>original.slice(i).some(y=>legal(x,y))).map(x=>distances.get(id(x)))),x=search(r,{incomingEdge:a,currentOrdinal:i,maxDistanceM:20000});
   if(Number.isFinite(ref)){assert.equal(x.candidateAccepted,true);near(x.candidateDistanceM,ref)}else assert.equal(x.status,'NO-CANDIDATE-IN-VERIFIED-SET')
  }
 }
});
test('independent transition postcheck disagreement refuses even the shortest candidate',async()=>{
 const f=await fixture(),m=await rebuildInstalledSetV4(f.catalog,f.manifest,{expectedManifestSha:f.expectedManifestSha}),bindingId='a'.repeat(64),original=[e(2,3,20),e(3,6,70)];
 const s=createBoundRejoinSearchV4({graph:m.graph,original,bindingId,checkRejoin:()=>({candidateAccepted:false})});
 const x=s({selectedBindingId:bindingId,incomingEdge:e(1,2,10),currentOrdinal:0});assert.equal(x.status,'POSTCHECK-REFUSED');assert.equal(x.candidateDistanceM,null);guard(x)
});
test('indexed long repeated route selects an ordinal at the end without rescanning all previous points',async()=>{
 const f=await fixture(),m=await rebuildInstalledSetV4(f.catalog,f.manifest,{expectedManifestSha:f.expectedManifestSha}),bindingId='c'.repeat(64),cycle=[e(2,4,40),e(4,5,50),e(5,3,60),e(3,2,20)],original=Array.from({length:20000},(_,i)=>cycle[i%4]);
 let chosen=null;const s=createBoundRejoinSearchV4({graph:m.graph,original,bindingId,checkRejoin:({targetOrdinal,detourEdges})=>{chosen=targetOrdinal;return {candidateAccepted:true,distanceM:km(detourEdges),transitionCount:detourEdges.length+1}}});
 const x=s({selectedBindingId:bindingId,incomingEdge:e(1,2,10),currentOrdinal:19996,maxWork:32});assert.equal(x.candidateAccepted,true);assert.equal(x.zeroDetour,true);assert.equal(chosen,19996);assert.ok(x.work<32)
});

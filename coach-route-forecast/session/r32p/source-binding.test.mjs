import test from 'node:test';import assert from 'node:assert/strict';
import {makePackV4,digestText,verifyPackV4} from '../../../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4,installMapSetV4,rebuildInstalledSetV4} from '../../../coach-route-choice/policy-v4/map-set-v4.mjs';
import {revisionKeyV4} from '../../../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {splitSelectedAxisV4} from '../../../coach-route-choice/policy-v4/projected-departure-v4.mjs';
import {bindSelectedRouteV4,selectedTraceDigestV4} from './source-binding.mjs';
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
async function bind(f,item,more={}){return bindSelectedRouteV4({...f,item,source:'imported',expectedTraceSha:await selectedTraceDigestV4(item),...more})}
const guard=r=>{for(const k of ['navigationAuthorized','routingAuthorized','activationAuthorized','routeGuidanceActive','roadIdentityProven','gpsAssociationProven','sourceAuthenticityProven','sourceClosureProven','voiceAllowed'])assert.equal(r[k],false);assert.equal(r.cadenceTarget,null)};
test('verified two-pack source binds whole selected open trace and exact transitions without returning directions',async()=>{
 const f=await fixture(),t=track([2,3,6]),before=structuredClone(t),r=await bind(f,t);
 assert.equal(r.status,'V4-TRACE-BOUND-CANDIDATE');assert.equal(r.edgeCount,2);assert.equal(r.transitionCount,1);assert.equal(r.mapVerified,true);assert.equal(r.originalModified,false);assert.deepEqual(t,before);guard(r)
});
test('same source rejects no turn across pack boundary for imported and generated selections',async()=>{
 const f=await fixture(),t=track([1,2,3]),g=await bind(f,t,{source:'generated',selectedEdges:[e(1,2,10),e(2,3,20)]}),i=await bind(f,t);
 for(const r of [g,i]){assert.equal(r.status,'TRANSITION-REFUSED');assert.equal(r.matched,false);assert.equal(r.ordinal,1);guard(r)}
});
test('only restriction and one-way or prohibited surface cannot be bypassed',async()=>{
 const f=await fixture({rs:[rel('only_straight_on')]});
 assert.equal((await bind(f,track([1,2,3]))).matched,true);
 assert.equal((await bind(f,track([1,2,4]))).status,'TRANSITION-REFUSED');
 assert.equal((await bind(f,track([2,1]))).status,'EDGE-NOT-ADMITTED');
 assert.equal((await bind(f,track([6,7]))).matched,false)
});
test('explicit generated identities must exist and reproduce the selected ordered coordinates',async()=>{
 const f=await fixture(),t=track([2,3,6]);
 assert.equal((await bind(f,t,{source:'generated',selectedEdges:[e(2,3,20),e(3,6,70)]})).matched,true);
 assert.equal((await bind(f,t,{source:'generated',selectedEdges:[e(2,4,40),e(4,5,50)]})).status,'EDGE-TRACE-MISMATCH');
 assert.equal((await bind(f,t,{source:'generated',selectedEdges:[e(2,3,999),e(3,6,70)]})).status,'EDGE-NOT-ADMITTED');
 assert.equal((await bind(f,t,{source:'generated',selectedEdges:[e(2,3,20)]})).status,'POINT-EDGE-COUNT')
});
test('reconstruct the selected V4 virtual-axis split from the pinned graph; do not trust an invented split',async()=>{
 const f=await fixture(),base=await rebuildInstalledSetV4(f.catalog,f.manifest,{expectedManifestSha:f.expectedManifestSha}),axis={from:2,to:3,wayId:20,fraction:.4,forward:true,reverse:true},s=splitSelectedAxisV4(base.graph,axis),v=s.departureNode,
 t={type:'trace',segments:[[s.graph.nodes.get(v),s.graph.nodes.get(3),s.graph.nodes.get(6)].map(n=>({lat:n.lat,lon:n.lon,ele:null}))]},edges=[e(v,3,20),e(3,6,70)];
 const r=await bind(f,t,{source:'generated',selectedEdges:edges,axis});assert.equal(r.matched,true);assert.equal(r.projectionRebuilt,true);
 assert.equal((await bind(f,t,{source:'generated',selectedEdges:edges})).matched,false);await assert.rejects(bind(f,t,{source:'generated',selectedEdges:edges,axis:{...axis,wayId:999}}),/AXIS/);guard(r)
});
test('arbitrary or ambiguous GPX points remain unbound; no invisible snapping',async()=>{
 const f=await fixture(),t=track([2,3]);t.segments[0][0].lat+=.000001;
 assert.equal((await bind(f,t)).status,'NODE-IDENTITY-UNCERTAIN');
 const alt=await fixture({ws:[...ways,way(91,[2,3])]});assert.equal((await bind(alt,track([2,3]))).status,'EDGE-AMBIGUOUS');
 assert.equal((await bind(f,track([2,6]))).status,'EDGE-NOT-ADMITTED')
});
test('external pins, explicit consent, original trace and complete manifest required',async()=>{
 const f=await fixture(),t=track([2,3,6]);
 await assert.rejects(bind(f,t,{explicit:false}),/CONSENT/);
 await assert.rejects(bind(f,t,{expectedTraceSha:'0'.repeat(64)}),/TRACE-PIN/);
 await assert.rejects(bind(f,t,{expectedRevision:'1'.repeat(64)}),/MAP-PIN/);
 await assert.rejects(bind(f,t,{expectedManifestSha:'1'.repeat(64)}),/EXTERNAL-DIGEST/);
 f.catalog.rows.delete(f.expectedRevision+':zone-1');
 await assert.rejects(bind(f,t),/INCOMPLETE/)
});
test('tampered pack and insufficient working budget fail before route binding',async()=>{
 const f=await fixture(),t=track([2,3,6]);await assert.rejects(bind(f,t,{maxLoadBytes:1}),/WORKING-BUDGET/);
 const k=f.expectedRevision+':zone-0';f.catalog.rows.get(k).raw=f.catalog.rows.get(k).raw.replace('"tertiary"','"primary"');await assert.rejects(bind(f,t),/DIGEST/)
});
test('candidate rejoin checks incoming, all detour transitions and the final outgoing edge; no replacement',async()=>{
 const f=await fixture(),t=track([2,3,6]),r=await bind(f,t),incomingEdge=e(1,2,10),start={incomingEdge,currentOrdinal:0,selectedBindingId:r.bindingId};
 assert.equal(r.checkRejoin({...start,targetOrdinal:0,selectedBindingId:'0'.repeat(64)}).status,'BINDING-PIN-MISMATCH');
 assert.equal(r.checkRejoin({...start,targetOrdinal:0}).status,'REJOIN-TRANSITION-REFUSED');
 assert.equal(r.checkRejoin({...start,targetOrdinal:1,detourEdges:[e(2,3,20)]}).status,'DETOUR-TRANSITION-REFUSED');
 const yes=r.checkRejoin({...start,targetOrdinal:1,detourEdges:[e(2,4,40),e(4,5,50),e(5,3,60)]});
 assert.equal(yes.candidateAccepted,true);assert.equal(yes.transitionCount,4);assert.ok(yes.distanceM>0);assert.equal(yes.originalReplaced,false);assert.equal(yes.searchPerformed,false);guard(yes);
 assert.equal(r.checkRejoin({...start,incomingEdge:e(9,2,999),targetOrdinal:1}).status,'INCOMING-EDGE-UNKNOWN');
 assert.equal(r.checkRejoin({...start,currentOrdinal:1,targetOrdinal:0}).status,'ORDINAL-REVIEW');
 t.segments[0].reverse();assert.equal(r.checkRejoin({...start,targetOrdinal:0}).status,'REJOIN-TRANSITION-REFUSED')
});
test('interruption, discontinuous trace and unsupported GPS-to-edge inference explicit',async()=>{
 const f=await fixture(),t=track([2,3,6]);await assert.rejects(bind(f,t,{signal:{aborted:true}}),/INTERRUPTED/);
 await assert.rejects(selectedTraceDigestV4({type:'trace',segments:[t.segments[0].slice(0,2),t.segments[0].slice(1)]}),/TRACE-REVIEW/);
 const r=await bind(f,t);assert.equal(r.checkRejoin({incomingEdge:e(1,2,10),targetOrdinal:0,currentOrdinal:0,signal:{aborted:true}}).status,'INTERRUPTED');assert.equal(r.gpsAssociationProven,false)
});

import test from 'node:test';import assert from 'node:assert/strict';
import {makePackV4,digestText,verifyPackV4} from '../../../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4,installMapSetV4} from '../../../coach-route-choice/policy-v4/map-set-v4.mjs';
import {revisionKeyV4} from '../../../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {selectedTraceDigestV4} from '../r32q/source-binding.mjs';
import {prepareDirectionalCandidatesV4} from './directional-candidates.mjs';
const node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}});
const way=(id,nodes,name)=>({type:'way',id,nodes,tags:{highway:'residential',name,surface:'asphalt'}});
// Inbound south to north; planned turn east. All segments <250 m, independent
// synthetic French grid and an unused straight branch at the junction.
const ns=[node(1,48,1),node(2,48.0015,1),node(3,48.003,1),node(4,48.0045,1),node(5,48.006,1),node(6,48.006,1.002),node(7,48.006,1.004),node(8,48.006,1.006),node(9,48.0075,1),node(10,48.009,1)];
const ws=[way(11,[1,2,3,4,5],'A'),way(12,[5,6,7,8],'B'),way(13,[5,9,10],'C')];
async function fixture({relations=[],names=true}={}){
 const raw={dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',nodes:ns,ways:names?ws:ws.map(w=>({...w,tags:{...w.tags,name:''}})),relations};
 const pack=await makePackV4(raw,[47.99,.99,48.02,1.02],{id:'pilot',source:'synthetic'});
 const manifest=await sealMapSetV4([pack]),expectedManifestSha=await digestText(manifest);
 const rows=new Map(),catalog={async install(raw){const {meta}=await verifyPackV4(raw),revision=await revisionKeyV4(meta);rows.set(revision+':'+meta.id,{raw});return {revision,id:meta.id,alreadyPresent:false}},async readPack(rev,id){return rows.get(rev+':'+id)??null}};
 const rec=await installMapSetV4(catalog,manifest,async()=>pack,{expectedManifestSha,explicit:true});
 const item={type:'trace',segments:[ns.slice(0,8).map(n=>({lat:n.lat,lon:n.lon,ele:null}))]};
 return {catalog,manifest,expectedManifestSha,expectedRevision:rec.revision,item,expectedTraceSha:await selectedTraceDigestV4(item),source:'imported',explicit:true};
}
const guard=r=>{assert.equal(r.navigationAuthorized,false);assert.equal(r.voiceAllowed,false);assert.equal(r.routeChanged,false);assert.equal(r.cadenceTarget,null);assert.equal(r.terrainValidated,false)};
test('exact V4 binding feeds the existing C45 T-junction engine, converts chainage, never qualifies direction',async()=>{
 const f=await fixture(),original=JSON.stringify(f.item),r=await prepareDirectionalCandidatesV4(f);
 assert.equal(r.status,'CANDIDATES-ONLY');assert.equal(r.candidates.length,1);const c=r.candidates[0];assert.equal(c.type,'intersection');assert.equal(c.side,'droite');assert.ok(c.startM>650&&c.startM<690);assert.equal(c.qualified,false);guard(r);assert.equal(JSON.stringify(f.item),original);
});
test('refuse changed trace pin and changed map pin',async()=>{const f=await fixture();for(const x of [{...f,expectedTraceSha:'0'.repeat(64)},{...f,expectedManifestSha:'0'.repeat(64)}]){const r=await prepareDirectionalCandidatesV4(x);assert.equal(r.status,'SOURCE-REVIEW');assert.deepEqual(r.candidates,[]);guard(r)}});
test('missing pack cannot create candidate; no consent or interrupted source also silent',async()=>{const f=await fixture();for(const x of [{...f,catalog:{readPack:async()=>null}},{...f,explicit:false},{...f,signal:{aborted:true}}]){const r=await prepareDirectionalCandidatesV4(x);assert.deepEqual(r.candidates,[]);guard(r)}});
test('exact trace without road identities cannot invent instruction',async()=>{const f=await fixture({names:false}),r=await prepareDirectionalCandidatesV4(f);assert.equal(r.status,'CANDIDATES-ONLY');assert.deepEqual(r.candidates,[]);guard(r)});
test('restricted selected turn refuses binding even if old geometry would suggest a direction',async()=>{const rel={type:'relation',id:55,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:11,role:'from'},{type:'node',ref:5,role:'via'},{type:'way',ref:12,role:'to'}]};const f=await fixture({relations:[rel]}),r=await prepareDirectionalCandidatesV4(f);assert.equal(r.status,'TRACE-NOT-BOUND');assert.deepEqual(r.candidates,[]);guard(r)});
test('one snapshot survives mutation of caller trace during async reads',async()=>{const f=await fixture(),read=f.catalog.readPack.bind(f.catalog);f.catalog.readPack=async(...args)=>{f.item.segments[0][5].lon=1.010;return read(...args)};const r=await prepareDirectionalCandidatesV4(f);assert.equal(r.status,'CANDIDATES-ONLY');assert.equal(r.candidates.length,1);assert.equal(r.candidates[0].side,'droite');guard(r)});
